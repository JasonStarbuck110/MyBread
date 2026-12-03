const XP_PER_LEVEL = 100;
const MAX_LEVEL = 999;

function levelFromXp(xp) {
    return Math.min(Math.floor(xp / XP_PER_LEVEL) + 1, MAX_LEVEL);
}

module.exports = {
    MAX_LEVEL,
    XP_PER_LEVEL,
    levelFromXp
};
