const plaza = require('./plaza')

module.exports = kit => plaza(kit, {
  id:'grand-compass-plaza', name:'Grand Compass Plaza', seed:71,
  radius:5.55, dial:2.95, courses:[[3.56,24],[4.29,24],[5.03,32],[5.55,48]],
  count:5, orbit:4.35, foot:.64, rim:.44, height:.92
})
