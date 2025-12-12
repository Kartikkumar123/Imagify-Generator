import userModel from "../models/userModel.js";
import bcrypt from "bcrypt";     
import jwt from "jsonwebtoken";
import razorpay from 'razorpay';
import transactionModel from "../models/transactionModel.js";

// REGISTER USER
const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.json({ success: false, message: 'Missing Details' });
    }

    const salt = await bcrypt.genSalt(10);             
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new userModel({ name, email, password: hashedPassword });
    const user = await newUser.save();

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);

    res.json({ success: true, token, user: { name: user.name, _id: user._id } });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// LOGIN USER
const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const user = await userModel.findOne({ email });

    if (!user) return res.json({ success: false, message: 'User does not exist' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.json({ success: false, message: 'Invalid Credentials' });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);

    res.json({ success: true, token, user: { name: user.name, _id: user._id } });
  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });  
  }
};

// USER CREDITS
const userCredits = async (req, res) => {
  try {
    const user = await userModel.findById(req.userId);
    if (!user) return res.json({ success: false, message: 'User not found' });

    res.json({ 
      success: true, 
      credits: user.creditBalance || 0, 
      user: { name: user.name, _id: user._id }
    });
  } catch (error) {
    res.json({ success: false, message: error.message });
  }
};

// RAZORPAY INSTANCE
const razorpayInstance = new razorpay({
  key_id: process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET
});

// PAYMENT INIT
const paymentRazorpay = async (req, res) => {
  try {
    const userId = req.userId;
    const { planId } = req.body;

    if (!userId || !planId) return res.json({ success: false, message: "Missing Details" });

    const userData = await userModel.findById(userId);
    if (!userData) return res.json({ success: false, message: "User not found" });

    let credits, amount;
    switch (planId) {
      case "Basic":
        credits = 100;
        amount = 10;
        break;
      case "Advanced":
        credits = 500;
        amount = 50;
        break;
      case "Business":
        credits = 5000;
        amount = 250;
        break;
      default:
        return res.json({ success: false, message: "Plan not found" });
    }

    const newTransaction = await transactionModel.create({
      userId,
      plan: planId,
      amount,
      credits,
      date: Date.now(),
      payment: false
    });

    const options = {
      amount: amount * 100,
      currency: process.env.CURRENCY || 'USD',
      receipt: newTransaction._id.toString(),
    };

    razorpayInstance.orders.create(options, (error, order) => {
      if (error) {
        console.log(error);
        return res.json({ success: false, message: "Payment Failed" });
      }
      res.json({ success: true, order });
    });

  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

// PAYMENT VERIFY
const verifyRazorpay = async (req, res) => {
  try {
    const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature) {
      return res.json({ success: false, message: "Missing Payment Details" });
    }

    const orderInfo = await razorpayInstance.orders.fetch(razorpay_order_id);
    if (!orderInfo) return res.json({ success: false, message: "Order not found" });

    const transactionData = await transactionModel.findById(orderInfo.receipt);
    if (!transactionData) return res.json({ success: false, message: "Transaction not found" });

    if (transactionData.payment) {
      return res.json({ success: false, message: "Payment already processed" });
    }

    if (orderInfo.status === 'paid') {
      const userData = await userModel.findById(transactionData.userId);
      if (!userData) return res.json({ success: false, message: "User not found" });

      const creditBalance = (userData.creditBalance || 0) + transactionData.credits;
      await userModel.findByIdAndUpdate(userData._id, { creditBalance });
      await transactionModel.findByIdAndUpdate(transactionData._id, { payment: true });

      return res.json({ success: true, message: "Credits Added Successfully" });
    } else {
      return res.json({ success: false, message: "Payment Failed" });
    }

  } catch (error) {
    console.log(error);
    res.json({ success: false, message: error.message });
  }
};

export { registerUser, loginUser, userCredits, paymentRazorpay, verifyRazorpay };
