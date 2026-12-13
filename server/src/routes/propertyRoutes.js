const express = require("express");
const c = require("../controllers/propertyController");
const {
  validId,
  validateCreate,
  validateReview,
  parseListQuery,
} = require("../middleware/validate");

const router = express.Router();

const { auth, optional } = require("../middleware/auth");
router.get(
  "/",
  parseListQuery,
  (req, res, next) => (req.listQuery.scope ? auth(req, res, next) : next()),
  c.listProperties,
);
router.post("/", auth, validateCreate, c.createProperty);
router.get("/suggestions", c.suggestions);
router.post("/nearby", parseListQuery, c.listProperties);
router.get("/:id", validId, optional, c.getProperty);
router.patch("/:id", auth, validId, c.updateProperty); // validation happens inside (needs the stored listing)
router.delete("/:id", auth, validId, c.deleteProperty);
router.post("/:id/reviews", validId, validateReview, c.addReview);

module.exports = router;
