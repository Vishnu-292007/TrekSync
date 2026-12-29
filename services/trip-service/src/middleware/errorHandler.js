const errorHandler=(err,req,res,next)=>{
    const validation = ["CastError", "ValidationError"].includes(err.name);
    const statusCode = validation ? 400 : err.statusCode || 500;
    if (statusCode >= 500) console.error("Trip request failed", err.name);
    res.status(statusCode).json({
        success:false,
        message: statusCode >= 500 ? "Trip service unavailable" : validation ? "Invalid trip fields" : err.message,
        data:null
    });
};
export default errorHandler;
