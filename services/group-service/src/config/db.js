import mongoose from 'mongoose';

const connectDB = async() => {
    try{
        const conn=await mongoose.connect(process.env.MONGO_URI);
        console.log("MongoDB Connected Successfully");
    }catch(error)
    {
        console.log("MongoDb Connection Failed",error.message);
        throw error;
    }
};

export default connectDB;