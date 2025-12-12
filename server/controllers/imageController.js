import FormData from "form-data";
import userModel from "../models/userModel.js";
import axios from "axios";


export const generateImage = async (req,res)=>{
  try {
    const { prompt } = req.body;
    const user = await userModel.findById(req.userId); // ✅ use req.userId

    if(!user || !prompt){
      return res.json({ success: false, message: "Missing Details"});
    }

    if(user.creditBalance <= 0){
      return res.json({success: false, message: "No Credit Balance", creditBalance: 0})
    }

    const formData = new FormData()
    formData.append('prompt', prompt)

    const {data} = await axios.post('https://clipdrop-api.co/text-to-image/v1', formData, {
      headers: { 'x-api-key': process.env.CLIPDROP_API },
      responseType:'arraybuffer'
    })

    const base64Image = Buffer.from(data,'binary').toString('base64')
    const resultImage = `data:image/png;base64,${base64Image}`

    // ✅ decrement credit and save
    user.creditBalance -= 1
    await user.save()

    res.json({
      success: true,
      message: "Image Generated",
      creditBalance: user.creditBalance,
      resultImage
    })
    
  } catch (error) {
    return res.json({ success: false, message: error.message });
  }
}
