module.exports = {
  // ======================
  // GRADE
  // ======================
  requestsChannelId: "1477408781964017855",
  logChannelId: "1477415274994073610",

  reviewerRoleIds: [
    "1477410399384244264",
    "1477410518598946836",
    "1477410481978343455",
  ],

  gradeRoleIds: [
    "1477415866696990912",
    "1477415742969217278",
    "1477415963740606626",
    "1477415985605644369",
    "1477416010817470638",
    "1477416154896273499",
    "1477416184130437354",
    "1477416197732438207",
    "1477416225872281742",
    "1477416245421805799",
    "1477416276400934932",
    "1477416304557424661",
    "1477416334848688211",
    "1477416366796574801",
    "1477416395896651847",
  ],

  removeOldGradeOnAccept: true,

  // ======================
  // RENFORT
  // ======================
  renfortChannelId: "1477420096073764934",
  renfortPingRoleId: "1473730802905776259",

  // ======================
  // SANCTIONS
  // ======================
  sanctionChannelId: "1477426797619449999",
  sanctionLogChannelId: "1477426822928142624",

  sanctionAllowedRoleIds: [
    "1477410399384244264",
    "1477410518598946836",
  ],

  sanctionRoleIds: {
    avert: "1477428737644560464",
    blame1: "1477428597454012508",
    blame2: "1477428634150244362",
    suspendue: "1477428701397258370",
  },

  // ======================
  // LICENCIEMENT
  // ======================
  citizenRoleId: "1477430978417918165",

  // ======================
  // SAISIS
  // ======================
  depotSaisisChannelId: "1477433440461656155",
  retraitSaisisChannelId: "1477434471610323227",

  // ======================
  // ABSENCES
  // ======================
  absenceChannelId: "1477438024710361203",
  absentRoleId: "1477437768861876245",

  // ======================
  // GAV
  // ======================
  gavChannelId: "1477450734919483442",
  gavForgetChannelId: "1477453963065295040",

  // ======================
  // LISTE EFFECTIFS
  // ======================
  staffListChannelId: "1477467292857274368",
  staffListUpdateMinutes: 10,

  staffListRoles: [
    // ================= OFFICE OF THE SHERIFF =================
    { section: "Office of the Sheriff", label: "⭐️⭐️⭐️⭐️⭐️ Sheriff", roleId: "1477416395896651847" },
    { section: "Office of the Sheriff", label: "⭐️⭐️⭐️⭐️ UnderSheriff", roleId: "1477416366796574801" },

    // ================= EXECUTIVE STAFF =================
    { section: "Executive Staff", label: "⭐️⭐️⭐️ Assistant Sheriff", roleId: "1477416334848688211" },
    { section: "Executive Staff", label: "⭐️⭐️ Division Chief", roleId: "1477416304557424661" },
    { section: "Executive Staff", label: "⭐️ Area Commander", roleId: "1477416276400934932" },
    { section: "Executive Staff", label: "⭐️ Captain", roleId: "1477416245421805799" },

    // ================= SUPERVISOR =================
    { section: "Supervisor", label: "⭐️ Lieutenant", roleId: "1477416225872281742" },
    { section: "Supervisor", label: "⭐️ Sergeant Major", roleId: "1477416197732438207" },
    { section: "Supervisor", label: "⭐️ Sergeant II", roleId: "1477416184130437354" },
    { section: "Supervisor", label: "⭐️ Sergeant I", roleId: "1477416154896273499" },

    // ================= APPLICATION UNIT =================
    { section: "Application Unit", label: "🤠 Senior Deputy Sheriff", roleId: "1477416010817470638" },
    { section: "Application Unit", label: "🤠 Deputy Sheriff III", roleId: "1477415963740606626" },
    { section: "Application Unit", label: "🤠 Deputy Sheriff II", roleId: "1477415985605644369" },
    { section: "Application Unit", label: "🤠 Deputy Sheriff I", roleId: "1477415742969217278" },
    { section: "Application Unit", label: "🤠 Deputy Sheriff Trainee", roleId: "1477415866696990912" },
  ],
};