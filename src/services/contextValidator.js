const validateContext = ({ role, campus, accessKey }) => {
  let result = {
    isAllowed: true,
    reason: "Access granted",
    restrictions: {},
  };

  // 🔐 Access Key must exist (but we no longer hardcode it — DB validates it)
  if (!accessKey || accessKey.trim() === "") {
    return {
      isAllowed: false,
      reason: "Access key is required",
      restrictions: {},
    };
  }

  // 🎓 Role-Based Rules
  if (role === "Student") {
    result.restrictions = {
      maxViews: 5,
      expiryMinutes: 60,
    };
  }

  if (role === "Faculty") {
    result.restrictions = {
      maxViews: 20,
      expiryMinutes: 180,
    };
  }

  return result;
};

module.exports = { validateContext };