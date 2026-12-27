import {
  registerUserService,
  loginUserService,
  getUserProfileService,
} from "../services/user.service.js";
import generateToken from "../utils/generateToken.js";

const registerUser = async (req, res, next) => {
  try {
    const { name, email, phone, password } = req.body;

    const newUser = await registerUserService(name, email, phone, password);
    const { password: _, ...safeUser } = newUser.toObject();
    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: safeUser,
    });
  } catch (error) {
    next(error);
  }
};

const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await loginUserService(email, password);
    const token = generateToken(user._id);
    const { password: _, ...safeUser } = user.toObject();
    res.status(200).json({
      success: true,
      message: "User logged in successfully",
      data: {
        user: safeUser,
        token,
      },
    });
  } catch (error) {
    next(error);
  }
};
const getUserProfile = async (req, res, next) => {
  try {
    const user = await getUserProfileService(req.userId);

    res.status(200).json({
      success: true,
      message: "User profile fetched successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

export { registerUser, loginUser, getUserProfile };
