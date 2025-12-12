import mongoose from "mongoose";

mongoose.connection.on('connected',()=>{
  console.log('DB Connected');
})

const connectDB = async ()=>{
  await mongoose.connect(`${process.env.MONGO_URI}/imagify`)
}

export default connectDB;