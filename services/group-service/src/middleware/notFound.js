const notFound = (req, res, next) => {

    const error = new Error("Route not found");
    error.statusCode = 404;

    return next(error);
};

export default notFound;