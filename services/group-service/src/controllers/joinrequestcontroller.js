import {
    sendJoinRequest,
    respondToJoinRequest,
    getPendingJoinRequests
} from "../services/joinrequestservice.js";

const sendJoinRequestController = async (req, res, next) => {

    try {
        const groupId = req.params.groupId;
        const userId = req.userId;

        const joinRequest = await sendJoinRequest(
            groupId,
            userId
        );

        return res.status(201).json({
            success: true,
            message: "Join request sent successfully",
            data: joinRequest
        });
    }
    catch (error) {
        next(error);
    }
};

const respondToJoinRequestController = async (req, res, next) => {

    try {
        const groupId = req.params.groupId;
        const requestId = req.params.requestId;
        const reviewedBy = req.userId;
        const { status } = req.body;

        const joinRequest = await respondToJoinRequest(
            groupId,
            requestId,
            reviewedBy,
            status
        );

        return res.status(200).json({
            success: true,
            message: `Join request ${status} successfully`,
            data: joinRequest
        });
    }
    catch (error) {
        next(error);
    }
};

const getPendingJoinRequestsController = async (req, res, next) => {

    try {
        const groupId = req.group._id;

        const joinRequests = await getPendingJoinRequests(groupId);

        return res.status(200).json({
            success: true,
            message: "Pending join requests retrieved successfully",
            data: joinRequests
        });
    }
    catch (error) {
        next(error);
    }
};

export {
    sendJoinRequestController,
    respondToJoinRequestController,
    getPendingJoinRequestsController
};