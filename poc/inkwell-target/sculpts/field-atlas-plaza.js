const plaza = require('./plaza')

module.exports = kit => plaza(kit, {
  id:'field-atlas-plaza', name:'Field Atlas Plaza', seed:83,
  radius:5.40, dial:2.15, courses:[[2.64,24],[3.34,24],[4.12,32],[4.88,32],[5.40,48]],
  count:3, orbit:3.15, foot:.60, rim:.46, height:.88,
  // North, southeast and southwest, in starter order.
  crystals:[0xff9457,0x6ee7a8,0x66ccff]
})
