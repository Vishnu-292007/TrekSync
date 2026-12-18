const validateCreateGroup = (req, res, next) => {
    if (!req.body ||typeof req.body !== "object" ||Array.isArray(req.body)) {
        const error = new Error("Invalid group data");
        error.statusCode = 400;
        return next(error);
    } else {
        return next();
    }
};

export { validateCreateGroup };