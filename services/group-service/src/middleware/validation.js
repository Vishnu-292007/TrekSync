import mongoose from "mongoose";

const validateJoinRequest = (req, res, next) => {
    // The requester always comes from the verified token.
    if (req.body !== undefined && (!req.body || Array.isArray(req.body) ||
        typeof req.body !== "object" || Object.keys(req.body).length)) {
        return next(Object.assign(new Error("Join requests take no fields"), { statusCode: 400 }));
    }
    return next();
};

const validateCreateGroup = (req, res, next) => {

    const groupData = req.body;

    if (
        !groupData ||
        typeof groupData !== "object" ||
        Array.isArray(groupData)
    ) {
        const error = new Error("Invalid group data");
        error.statusCode = 400;
        return next(error);
    }

    const allowedFields = [
        "name",
        "description",
        "visibility",
        "maxMembers",
        "joinPolicy"
    ];

    const fields = Object.keys(groupData);

    if (!fields.every(field => allowedFields.includes(field))) {
        const error = new Error("Invalid group fields");
        error.statusCode = 400;
        return next(error);
    }

    if (
        typeof groupData.name !== "string" ||
        groupData.name.trim() === ""
    ) {
        const error = new Error("Invalid group name");
        error.statusCode = 400;
        return next(error);
    }

    return next();
};

const validateUpdateGroup = (req, res, next) => {

    const updateData = req.body;

    if (
        !updateData ||
        typeof updateData !== "object" ||
        Array.isArray(updateData)
    ) {
        const error = new Error("Invalid update data");
        error.statusCode = 400;
        return next(error);
    }

    const allowedFields = [
        "name",
        "description",
        "visibility",
        "maxMembers",
        "joinPolicy"
    ];

    const fields = Object.keys(updateData);

    if (fields.length === 0) {
        const error = new Error("No update fields provided");
        error.statusCode = 400;
        return next(error);
    }

    if (!fields.every(field => allowedFields.includes(field))) {
        const error = new Error("Invalid update fields");
        error.statusCode = 400;
        return next(error);
    }

    return next();
};

const validateInviteUser = (req, res, next) => {

    const invitationData = req.body;

    if (
        !invitationData ||
        typeof invitationData !== "object" ||
        Array.isArray(invitationData)
    ) {
        const error = new Error("Invalid invitation data");
        error.statusCode = 400;
        return next(error);
    }

    const fields = Object.keys(invitationData);

    if (
        fields.length !== 1 ||
        !["email", "invitedUser"].includes(fields[0])
    ) {
        const error = new Error("Provide either email or invitedUser");
        error.statusCode = 400;
        return next(error);
    }

    if (fields[0] === "invitedUser") {
        if (
            typeof invitationData.invitedUser !== "string" ||
            !mongoose.isObjectIdOrHexString(invitationData.invitedUser)
        ) {
            const error = new Error("Invalid invited user ID");
            error.statusCode = 400;
            return next(error);
        }
    } else {
        const email = invitationData.email;
        if (
            typeof email !== "string" ||
            email.trim().length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            const error = new Error("Invalid email address");
            error.statusCode = 400;
            return next(error);
        }
    }

    return next();
};

const validateInvitationResponse = (req, res, next) => {

    const responseData = req.body;

    if (
        !responseData ||
        typeof responseData !== "object" ||
        Array.isArray(responseData)
    ) {
        const error = new Error("Invalid invitation response");
        error.statusCode = 400;
        return next(error);
    }

    const fields = Object.keys(responseData);

    if (
        fields.length !== 1 ||
        !fields.includes("status")
    ) {
        const error = new Error("Only status field is allowed");
        error.statusCode = 400;
        return next(error);
    }

    if (!["accepted", "rejected"].includes(responseData.status)) {
        const error = new Error("Invalid invitation status");
        error.statusCode = 400;
        return next(error);
    }

    return next();
};

const validateJoinRequestResponse = (req, res, next) => {

    const responseData = req.body;

    if (
        !responseData ||
        typeof responseData !== "object" ||
        Array.isArray(responseData)
    ) {
        const error = new Error("Invalid join request response");
        error.statusCode = 400;
        return next(error);
    }

    const fields = Object.keys(responseData);

    if (
        fields.length !== 1 ||
        !fields.includes("status")
    ) {
        const error = new Error("Only status field is allowed");
        error.statusCode = 400;
        return next(error);
    }

    if (!["approved", "rejected"].includes(responseData.status)) {
        const error = new Error("Invalid join request status");
        error.statusCode = 400;
        return next(error);
    }

    return next();
};

const validateMemberRole = (req, res, next) => {

    const roleData = req.body;

    if (
        !roleData ||
        typeof roleData !== "object" ||
        Array.isArray(roleData)
    ) {
        const error = new Error("Invalid member role data");
        error.statusCode = 400;
        return next(error);
    }

    const fields = Object.keys(roleData);

    if (
        fields.length !== 1 ||
        !fields.includes("role")
    ) {
        const error = new Error("Only role field is allowed");
        error.statusCode = 400;
        return next(error);
    }

    if (!["admin", "member"].includes(roleData.role)) {
        const error = new Error("Invalid member role");
        error.statusCode = 400;
        return next(error);
    }

    return next();
};

const validateTransferOwnership = (req, res, next) => {

    const ownershipData = req.body;

    if (
        !ownershipData ||
        typeof ownershipData !== "object" ||
        Array.isArray(ownershipData)
    ) {
        const error = new Error("Invalid ownership data");
        error.statusCode = 400;
        return next(error);
    }

    const fields = Object.keys(ownershipData);

    if (
        fields.length !== 1 ||
        !fields.includes("newOwnerId")
    ) {
        const error = new Error("Only newOwnerId field is allowed");
        error.statusCode = 400;
        return next(error);
    }

    if (
        typeof ownershipData.newOwnerId !== "string" ||
        !mongoose.isObjectIdOrHexString(ownershipData.newOwnerId)
    ) {
        const error = new Error("Invalid new owner ID");
        error.statusCode = 400;
        return next(error);
    }

    return next();
};

export {
    validateJoinRequest,
    validateCreateGroup,
    validateUpdateGroup,
    validateInviteUser,
    validateInvitationResponse,
    validateJoinRequestResponse,
    validateMemberRole,
    validateTransferOwnership
};
