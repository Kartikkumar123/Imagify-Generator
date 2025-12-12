import jwt from 'jsonwebtoken';

const userAuth = async (req, res, next) => {
  const token = req.headers.token; // ✅ get token from headers

  if (!token) {
    return res.json({ success: false, message: 'Not Authorized. Login Again' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.id) {
      return res.json({ success: false, message: 'Not Authorized. Login Again' });
    }

    req.userId = decoded.id; // ✅ attach userId to req
    next();
  } catch (error) {
    return res.json({ success: false, message: 'Token Invalid or Expired' });
  }
};

export default userAuth;
