import College from "../models/College.js";

export async function listColleges(req, res, next) {
  try {
    const filter = req.query.includePending === "true" ? {} : { status: "approved" };
    const colleges = await College.find(filter).sort({ status: 1, name: 1 });
    res.json(colleges);
  } catch (error) {
    next(error);
  }
}

export async function createCollege(req, res, next) {
  try {
    const name = String(req.body.name || "").trim();
    const groups = Array.isArray(req.body.groups)
      ? req.body.groups.map((group) => String(group).trim()).filter(Boolean)
      : String(req.body.groups || "")
          .split(",")
          .map((group) => group.trim())
          .filter(Boolean);

    if (!name) {
      return res.status(400).json({ message: "College name is required" });
    }

    const college = await College.findOneAndUpdate(
      { name },
      { name, groups, status: req.body.status || "approved", createdBy: req.body.createdBy || "admin" },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    res.status(201).json(college);
  } catch (error) {
    next(error);
  }
}

export async function approveCollege(req, res, next) {
  try {
    const college = await College.findByIdAndUpdate(
      req.params.id,
      { status: "approved", createdBy: req.body.approvedBy || "admin" },
      { new: true }
    );

    if (!college) {
      return res.status(404).json({ message: "College not found" });
    }

    res.json(college);
  } catch (error) {
    next(error);
  }
}
