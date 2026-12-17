import monggose from "mongoose";
import Group from "../models/groupmodel.js";

const createGroup=async(groupData,userId)=>
{
    const {name,description,visibility,maxMembers}=groupData;
    
    if(!name || typeof name !== "string" || name.trim() === "")
    {
        const error = new Error("Invalid group name");
        error.statusCode = 400;
        throw error;
    }
    else if(description !== undefined && typeof description !== "string")
    {
        const error =new Error("Description must be String");
        error.statusCode = 400;
        throw error;
    }
    else if(visibility !== undefined && !["public","private"].includes(visibility))
    {
        const error = new Error("Invalid visibility option");
        error.statusCode = 400;
        throw error;
    }
    else if(maxMembers !== undefined && (!Number.isInteger(maxMembers) || maxMembers <2 || maxMembers >100))
    {
        const error = new Error("Invalid maximum members value");
        error.statusCode = 400;
        throw error;
    }
    else if (!mongoose.isObjectIdOrHexString(userId)) {
        const error = new Error("Invalid user ID");
        error.statusCode = 401;
        throw error;
    }

    const group = new Group({
        name,
        description,
        visibility,
        maxMembers,
        createdBy: userId,
        members:[
            {
                userId:userId,
                role:"owner"
            }
        ]
    });
    
    return await group.save();
};

export {createGroup};