export const demoUsers = [
  { id: 'demo-dara', name: 'Dara (demo)', phone: '0000000001', asiaWeiLuy: true },
  { id: 'demo-sreypov', name: 'Sreypov (demo)', phone: '0000000002', asiaWeiLuy: true },
  { id: 'demo-sokha', name: 'Sokha (demo)', phone: '0000000003', asiaWeiLuy: false },
];

export function findDemoUser(phone: string) {
  if (!/^\+?[\d ()-]+$/.test(phone.trim())) return undefined;
  return demoUsers.find(user => user.phone === phone.replace(/\D/g, ''));
}
