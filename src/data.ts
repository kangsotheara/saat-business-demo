import { snapshotSupplyLine } from './supply-orders.ts';
import { detergentChannels, platformDetergentMenu, platformDetergentPrice } from './detergent.ts';
import type { Alert, BusinessData, BusinessLocation, Currency, FullSizeVendingProfile, Kind, Machine, MiniVendingProfile, Market, Scenario, Supply, Transaction, WaterFilterStage } from './models.ts';
import { demoRevenueUsers } from './revenue-sharing.ts';
import { evPriceUsdCents } from './ev.ts';
import { cambodiaMachineCurrency, demoPrice, markets } from './markets.ts';
import { sampleLockerCount, sampleLockerId, sampleMenuItem } from './coffee-noodle.ts';

export const timezone = 'Asia/Phnom_Penh';
const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
});

export function businessDay(date = new Date()): string {
  const parts = Object.fromEntries(dateFormatter.formatToParts(date).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
}

export function offsetDay(day: string, offset: number): string {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function dateRange(period: string, today: string): [string, string] {
  const first = today.slice(0, 8) + '01';
  if (period === 'yesterday') return [offsetDay(today, -1), offsetDay(today, -1)];
  if (period === 'week') return [offsetDay(today, -6), today];
  if (period === 'month') return [first, today];
  if (period === 'lastMonth') {
    const last = offsetDay(first, -1);
    return [last.slice(0, 8) + '01', last];
  }
  return [today, today];
}

export const locations = [
  { id: 'tk', name: 'TK Avenue', km: 'ធីខេ អាវិន្យូ', address: ['Toul Kork, Phnom Penh', 'ទួលគោក ភ្នំពេញ'], pin: { lat: 11.58368, lng: 104.90440, x: 31, y: 29 } },
  { id: 'chip', name: 'Chip Mong 271', km: 'ជីប ម៉ុង ២៧១', address: ['Chamkarmon, Phnom Penh', 'ចំការមន ភ្នំពេញ'], pin: { lat: 11.53058, lng: 104.92058, x: 43, y: 69 } },
  { id: 'aeon', name: 'AEON Mall Sen Sok', km: 'អ៊ីអន ម៉ល សែនសុខ', address: ['Sen Sok, Phnom Penh', 'សែនសុខ ភ្នំពេញ'], pin: { lat: 11.60004, lng: 104.88610, x: 17, y: 13 } },
  { id: 'borey', name: 'Peng Huoth', km: 'ប៉េង ហួត', address: ['Chbar Ampov, Phnom Penh', 'ច្បារអំពៅ ភ្នំពេញ'], pin: { lat: 11.51492, lng: 104.96103, x: 79, y: 80 } },
  { id: 'russey', name: 'Russey Keo Market', km: 'ផ្សារឫស្សីកែវ', address: ['Russey Keo, Phnom Penh', 'ឫស្សីកែវ ភ្នំពេញ'], pin: { lat: 11.61501, lng: 104.92046, x: 65, y: 20 } },
  { id: 'bkk', name: 'BKK Market', km: 'ផ្សារបឹងកេងកង', address: ['Boeung Keng Kang, Phnom Penh', 'បឹងកេងកង ភ្នំពេញ'], pin: { lat: 11.54872, lng: 104.92327, x: 59, y: 48 } },
] as const satisfies readonly BusinessLocation[];

export function marketLocations(market: Market): readonly BusinessLocation[] {
  if (market === 'KH') return locations;
  return locations.map(({ id, pin }, index) => {
    const name = market === 'VN' ? `Điểm mẫu ${index + 1}` : `ຈຸດທົດລອງ ${index + 1}`;
    const address = market === 'VN' ? `${name}, TP. Hồ Chí Minh` : `${name}, ວຽງຈັນ`;
    return { id, name, km: name, address: [address, address], pin: { x: pin.x, y: pin.y } };
  });
}
export const kinds: Kind[] = ['water', 'ice', 'coffee', 'detergent', 'snack', 'wash', 'ev', 'other', 'noodle', 'condom', 'mini', 'protein', 'wallMount', 'helmet', 'shoe'];
export const artByKind = Object.fromEntries(kinds.map((kind, index) => [kind, ['helmet', 'shoe'].includes(kind) ? kinds.indexOf('wash') : kind === 'protein' ? kinds.indexOf('coffee') : ['noodle', 'condom', 'mini', 'wallMount'].includes(kind) ? kinds.indexOf('snack') : index])) as Record<Kind, number>;

const products: [string, Kind, string, Currency, 'dryer'?][] = [
  ['SW-TK001', 'water', 'tk', 'KHR'], ['SI-CM002', 'ice', 'chip', 'KHR'],
  ['EV-AE003', 'ev', 'aeon', 'KHR'], ['WS-PH004', 'wash', 'borey', 'KHR'],
  ['CF-BK005', 'coffee', 'bkk', 'KHR'], ['DT-RK006', 'detergent', 'russey', 'KHR'],
  ['SW-CM007', 'water', 'chip', 'KHR'], ['VM-AE008', 'snack', 'aeon', 'KHR'],
  ['SI-RK009', 'ice', 'russey', 'KHR'], ['CF-TK010', 'coffee', 'tk', 'KHR'],
  ['RF-PH011', 'other', 'borey', 'KHR'], ['SW-BK012', 'water', 'bkk', 'KHR'],
  [sampleLockerId, 'noodle', 'tk', 'KHR'],
];
const cambodiaAssignedProducts: typeof products = [
  ['CV-CM014', 'condom', 'chip', 'KHR'], ['MV-AE015', 'mini', 'aeon', 'USD'],
  ['MV-TK016', 'mini', 'tk', 'KHR'],
];
// Platform hardware assignments used by the local demo.
const platformMiniProfiles: Partial<Record<string, MiniVendingProfile>> = {
  'MV-AE015': { channelCount: 8, billAcceptor: false },
  'MV-TK016': { channelCount: 4, billAcceptor: true },
};
const platformFullSizeProfiles: Partial<Record<string, FullSizeVendingProfile>> = {
  'VM-AE008': { channelCount: 24, cooling: true },
};
const otherDemoPrices: Record<Exclude<Kind, 'water'>, number> = {
  ice: 60, coffee: 170, detergent: 90, snack: 145, condom: 175, mini: 150, protein: 250, wallMount: 125, helmet: 100, shoe: 150, noodle: 125, wash: 260, ev: evPriceUsdCents, other: 120,
};
const kindNames: Record<Kind, string> = {
  water: 'Water', ice: 'Ice', coffee: 'Coffee', detergent: 'Clean',
  snack: 'Full-size Vending', condom: 'Condom Vending', mini: 'Mini Vending', protein: 'Protein Vending', wallMount: 'Wall Mount Vending',
  helmet: 'Helmet cleaning vending', shoe: 'Shoe cleaning vending', noodle: 'Noodle Locker', wash: 'Wash', ev: 'EV Charge', other: 'Refill',
};
export const supplies: Supply[] = [
  { id: 'filter', name: ['Water filter cartridge','ស្នូលតម្រងទឹក','Lõi lọc nước','ໄສ້ຕອງນ້ຳ'], description: ['Replacement cartridge for SAAT water dispensers.','ស្នូលសម្រាប់ផ្លាស់ប្តូរតម្រងម៉ាស៊ីនទឹក SAAT។','Lõi thay thế cho máy nước SAAT.','ໄສ້ຕອງສຳລັບປ່ຽນໃຫ້ເຄື່ອງນ້ຳ SAAT.'], kinds: ['water'], price: 2500, prices: { USD: 2500, KHR: 100000, VND: 625000, LAK: 550000 }, deliveryUnits: 1, art: 8 },
  { id: 'detergent', name: ['Liquid detergent','ទឹកសាប៊ូបោកខោអាវ','Nước giặt','ນ້ຳຢາຊັກຜ້າ'], description: ['Concentrated liquid detergent, 2 L.','ទឹកសាប៊ូខាប់ ចំណុះ ២ លីត្រ។','Nước giặt đậm đặc, 2 L.','ນ້ຳຢາຊັກຜ້າເຂັ້ມຂຸ້ນ, 2 ລິດ.'], kinds: ['wash','detergent'], price: 1800, prices: { USD: 1800, KHR: 72000, VND: 450000, LAK: 396000 }, deliveryUnits: 3, art: 9 },
  { id: 'beans', name: ['Coffee beans','គ្រាប់កាហ្វេ','Hạt cà phê','ເມັດກາເຟ'], description: ['Medium roast whole beans, 1 kg.','គ្រាប់កាហ្វេលីងមធ្យម ១ គីឡូក្រាម។','Cà phê nguyên hạt rang vừa, 1 kg.','ກາເຟເມັດຄົ່ວລະດັບກາງ, 1 ກິໂລ.'], kinds: ['coffee'], price: 3500, prices: { USD: 3500, KHR: 140000, VND: 875000, LAK: 770000 }, deliveryUnits: 2, art: 10 },
  { id: 'bags', name: ['Ice bags','ថង់ទឹកកក','Túi đựng đá','ຖົງໃສ່ນ້ຳກ້ອນ'], description: ['Pack of 100 food-grade ice bags.','ថង់ទឹកកកសម្រាប់អាហារ ១០០ ថង់។','Gói 100 túi đựng đá dùng cho thực phẩm.','ຊຸດຖົງໃສ່ນ້ຳກ້ອນສຳລັບອາຫານ 100 ຖົງ.'], kinds: ['ice'], price: 1200, prices: { USD: 1200, KHR: 48000, VND: 300000, LAK: 264000 }, deliveryUnits: 1, art: 11 },
  { id: 'valve', name: ['Water valve','សន្ទះទឹក','Van nước','ວາວນ້ຳ'], description: ['Replacement dispensing valve.','សន្ទះសម្រាប់ជំនួសក្នុងប្រព័ន្ធបញ្ចេញទឹក។','Van cấp nước thay thế.','ວາວຈ່າຍນ້ຳສຳລັບປ່ຽນ.'], kinds: ['water','other'], price: 2900, prices: { USD: 2900, KHR: 116000, VND: 725000, LAK: 638000 }, deliveryUnits: 1, art: 12 },
  { id: 'tools', name: ['Service tool kit','ប្រអប់ឧបករណ៍ជួសជុល','Bộ dụng cụ bảo trì','ຊຸດເຄື່ອງມືບຳລຸງ'], description: ['Essential tools for routine upkeep.','ឧបករណ៍ចាំបាច់សម្រាប់ថែទាំជាប្រចាំ។','Dụng cụ cơ bản để bảo trì định kỳ.','ເຄື່ອງມືພື້ນຖານສຳລັບບຳລຸງຕາມຮອບ.'], kinds: ['water','ice','coffee','detergent','snack','wash','ev','other'], price: 3200, prices: { USD: 3200, KHR: 128000, VND: 800000, LAK: 704000 }, deliveryUnits: 4, art: 13 },
  { id: 'cleaner', name: ['Surface cleaner','ទឹកសម្អាតផ្ទៃ','Dung dịch vệ sinh bề mặt','ນ້ຳຢາທຳຄວາມສະອາດພື້ນຜິວ'], description: ['Cleaner for external cabinet surfaces.','ទឹកសម្អាតផ្ទៃខាងក្រៅរបស់ម៉ាស៊ីន។','Dung dịch vệ sinh vỏ ngoài của máy.','ນ້ຳຢາທຳຄວາມສະອາດຜິວດ້ານນອກຂອງເຄື່ອງ.'], kinds: ['water','ice','coffee','wash','snack','other'], price: 900, prices: { USD: 900, KHR: 36000, VND: 225000, LAK: 198000 }, deliveryUnits: 2, art: 14 },
];

function demoFilterSchedule(today: string, installed: string, index: number): WaterFilterStage[] {
  return [
    { name: 'sedimentStage', replaced: offsetDay(today, -33 - index), due: offsetDay(today, 7 - index) },
    { name: 'carbonStage', replaced: offsetDay(today, -45 - index), due: offsetDay(today, 21 - index) },
    { name: 'carbonBlockStage', replaced: offsetDay(today, -45 - index), due: offsetDay(today, 21 - index) },
    { name: 'membraneStage', replaced: installed, due: offsetDay(today, 128 - index) },
    { name: 'postCarbonStage', replaced: offsetDay(today, -41 - index), due: offsetDay(today, 43 - index) },
  ];
}

// Only the opt-in menu trial adds machines and product snapshots to the original sample fleet.
const menuTrialMachines: typeof products = [
  ['PV-BK017', 'protein', 'bkk', 'KHR'], ['WM-CM018', 'wallMount', 'chip', 'KHR'],
  ['DR-PH019', 'wash', 'borey', 'KHR', 'dryer'],
  ['HC-TK020', 'helmet', 'tk', 'KHR'], ['SC-AE021', 'shoe', 'aeon', 'KHR'],
];
const menuTrialProducts: Partial<Record<Kind, readonly string[]>> = {
  mini: ['Green tea', 'Mineral water', 'Iced lemon tea', 'Coconut water'],
  condom: ['Classic', 'Ultra thin', 'Sensitive', 'Comfort fit'],
  water: ['Purified water', 'Chilled water', 'Mineral water', 'Alkaline water'],
  snack: ['Potato chips', 'Green tea', 'Cashew nuts', 'Chocolate wafer', 'Granola bar', 'Rice crackers'],
  protein: ['Chocolate whey', 'Vanilla whey', 'Banana protein', 'Strawberry protein', 'Matcha protein'],
  wallMount: ['Pocket tissues', 'Hand wipes', 'Face mask', 'Hand sanitizer'],
};
export function createDemo(today: string, scenario: Scenario = 'normal', market: Market = 'KH', menuTrial = false): BusinessData {
  if (scenario === 'empty') return { machines: [], transactions: [], orders: [], tickets: [], alerts: [] };

  const assigned = market === 'KH' ? [...products, ...cambodiaAssignedProducts, ...(menuTrial ? menuTrialMachines : [])] : products;
  const machines: Machine[] = assigned.map(([id, kind, location, originalCurrency, device], index) => {
    const mini = platformMiniProfiles[id];
    const fullSizeVending = platformFullSizeProfiles[id];
    const currency = market === 'KH' ? cambodiaMachineCurrency({ kind, mini }, originalCurrency)
      : kind === 'noodle' ? originalCurrency : markets[market].currency;
    const status = (scenario === 'offline' ? index % 3 !== 0 : index === 3 || index === 8) ? 'offline' : 'online';
    const machine: Machine = {
      id, name: device === 'dryer' ? 'SAAT Dry' : 'SAAT ' + kindNames[kind], kind, ...(device && { device }), location, currency, ...(mini && { mini }), ...(fullSizeVending && { fullSizeVending }), share: markets[market].revenueSplit ? [85, 90, 100, 80][index % 4] : 100,
      status, attention: [3, 6, 8].includes(index),
      lastSync: status === 'offline' ? offsetDay(today, -1) + 'T16:40:00+07:00' : today + 'T08:05:00+07:00',
      uptime: index === 11 || kind === 'ice' ? undefined : 96 + ((index * 13) % 39) / 10,
      installed: offsetDay(today, -220 - index * 8), warrantyUntil: offsetDay(today, 210 - index * 8),
      maintenance: { last: offsetDay(today, -23 - index), next: offsetDay(today, 7 - index) },
    };
    if (id === 'SW-CM007') machine.delegatedRole = 'manager';
    if (id === 'SW-BK012') machine.delegatedRole = 'viewer';
    if (kind === 'water') {
      const filters = demoFilterSchedule(today, machine.installed, index);
      machine.water = {
        filters,
        defaults: {
          pricePerLitre: markets[market].defaultPrice, operationEnabled: true, locationName: '',
          recipients: market === 'KH' && id === 'SW-TK001' ? [{ userId: demoRevenueUsers[0].id, basisPoints: 500 }] : [],
        },
        ownerCanEditSettings: id !== 'SW-BK012',
      };
      machine.maintenance = { last: filters[0].replaced, next: filters[0].due };
    }
    if (kind === 'ice') {
      const filters = demoFilterSchedule(today, machine.installed, index);
      machine.ice = {
        filters,
        defaults: { pricePerKg: demoPrice(otherDemoPrices.ice, currency), operationEnabled: true, locationName: '' },
      };
      machine.maintenance = { last: filters[0].replaced, next: filters[0].due };
    }
    if (kind === 'coffee') machine.measure = { code: 'cups', value: 24 + index * 3 };
    if (kind === 'noodle') machine.lockerCount = sampleLockerCount;
    if (kind === 'wash' || kind === 'helmet' || kind === 'shoe') machine.measure = { code: 'cycles', value: 412 };
    if (kind === 'ev') machine.measure = { code: 'power', value: 7.2 };
    if (kind === 'detergent') machine.detergentTanks = { '1': 'available', '2': 'empty', '3': 'available' };
    return machine;
  });

  const transactions: Transaction[] = [];
  const firstInstall = machines.reduce((first, machine) => machine.installed < first ? machine.installed : first, today);
  for (let day = today; day >= firstInstall; day = offsetDay(day, -1)) {
    // Seed by the receipt's business date to keep past sales stable across days.
    const dayIndex = Math.floor(Date.parse(day) / 86400000);
    machines.forEach((machine, index) => {
      if (day < machine.installed || machine.kind === 'noodle') return;
      const count = 8 + ((dayIndex * 7 + index * 3) % 15);
      const unitPrice = machine.kind === 'water' ? markets[market].defaultPrice : demoPrice(otherDemoPrices[machine.kind], machine.currency);
      for (let indexInDay = 0; indexInDay < count; indexInDay += 1) {
        if (day === today && machine.status === 'offline' && indexInDay > 3) continue;
        const n = dayIndex * 17 + index * 11 + indexInDay * 7;
        const hour = 6 + Math.floor(indexInDay / 2);
        const minute = indexInDay % 2 === 0 ? '12' : '38';
        const detergentChannel = machine.kind === 'detergent' ? detergentChannels[(n + Math.floor(indexInDay / 3)) % 3] : undefined;
        const menu = detergentChannel ? {
          id: 'detergent-' + detergentChannel,
          name: platformDetergentMenu[detergentChannel].name[0],
          price: platformDetergentPrice(detergentChannel, machine.currency),
        } : sampleMenuItem(machine, n + dayIndex * 5);
        const quantity = machine.kind === 'water' ? 5 + n % 16 : machine.kind === 'ice' ? 1 + n % 5 : 1 + n % 3;
        const items = menuTrial && market === 'KH' ? menuTrialProducts[machine.kind] : undefined;
        const slot = items ? (n + Math.floor(indexInDay / 3)) % items.length : 0;
        const gross = quantity * (menu?.price ?? unitPrice);
        transactions.push({
          id: 'TX-' + day.replaceAll('-', '') + '-' + String(index + 1).padStart(2, '0') + '-' + String(indexInDay + 1).padStart(2, '0'),
          day, time: String(hour).padStart(2, '0') + ':' + minute, machineId: machine.id, currency: machine.currency,
          gross, owner: Math.round(gross * machine.share / 100),
          quantity, payment: machine.kind === 'condom' || machine.mini?.billAcceptor === false || (n + dayIndex) % 5 < 3 ? 'digital' : 'cash',
          ...(items && { menuItemId: machine.kind + '-' + (slot + 1), itemName: items[slot] }),
          ...(menu && { menuItemId: menu.id, itemName: menu.name }),
          ...(detergentChannel && { detergentChannel }),
        });
      }
    });
  }
  transactions.sort((a, b) => b.day.localeCompare(a.day) || b.time.localeCompare(a.time) || b.id.localeCompare(a.id));
  const address = market === 'KH' ? 'TK Avenue, Phnom Penh' : marketLocations(market)[0].address[0];
  const orderCurrency = market === 'KH' ? 'USD' : markets[market].currency;
  const orderLine = (id: string, quantity: number) => snapshotSupplyLine(supplies.find(item => item.id === id)!, quantity, orderCurrency)!;
  const at = (offset: number, time: string) => offsetDay(today, offset) + 'T' + time + ':00+07:00';
  const orders: BusinessData['orders'] = [
    {
      id: 'ORD-1024', day: offsetDay(today, -4), status: 'shipping', address, market, currency: orderCurrency,
      deliveryFee: { USD: 150, KHR: 6000, VND: 32000, LAK: 25000 }[orderCurrency], lines: [orderLine('filter', 2)],
      events: [{ status: 'awaitingPayment', at: at(-4, '09:12') }, { status: 'pendingConfirmation', at: at(-4, '09:20') },
        { status: 'confirmed', at: at(-4, '10:05') }, { status: 'shipping', at: at(-1, '14:35') }],
    },
    {
      id: 'ORD-1008', day: offsetDay(today, -14), status: 'delivered', address, market, currency: orderCurrency,
      deliveryFee: { USD: 100, KHR: 4000, VND: 20000, LAK: 15000 }[orderCurrency], lines: [orderLine('beans', 1), orderLine('bags', 2)],
      events: [{ status: 'awaitingPayment', at: at(-14, '08:48') }, { status: 'pendingConfirmation', at: at(-14, '09:05') },
        { status: 'confirmed', at: at(-14, '11:10') }, { status: 'shipping', at: at(-13, '08:30') }, { status: 'delivered', at: at(-12, '15:25') }],
    },
  ];
  const tickets: BusinessData['tickets'] = [
    { id: 'SR-0512', machineId: machines[3].id, day: offsetDay(today, -1), category: 'connectivity', status: 'assigned', technician: 'Dara (demo)' },
    { id: 'SR-0501', machineId: machines[6].id, day: offsetDay(today, -2), category: 'filter', status: 'repair', technician: 'Sophea (demo)' },
    {
      id: 'SR-0498', machineId: machines[2].id, day: offsetDay(today, -11), category: 'routine', status: 'completed', technician: 'Dara (demo)',
      updates: [
        { status: 'pending', at: offsetDay(today, -11) + 'T08:30:00+07:00', actor: 'owner' },
        { status: 'accepted', at: offsetDay(today, -11) + 'T09:00:00+07:00', actor: 'platform' },
        { status: 'assigned', at: offsetDay(today, -11) + 'T09:15:00+07:00', actor: 'platform' },
        { status: 'repair', at: offsetDay(today, -10) + 'T13:00:00+07:00', actor: 'technician' },
        { status: 'completed', at: offsetDay(today, -10) + 'T14:00:00+07:00', actor: 'technician' },
      ],
      report: { at: offsetDay(today, -10) + 'T14:00:00+07:00', channel: 'onsite', author: 'Dara (demo)', summary: 'sampleEvServiceReport' },
    },
  ];
  const alerts: Alert[] = [
    { id: 'A-1', category: 'machines', code: 'offlineAlert', destination: 'machine/' + machines[3].id, context: machines[3].id, day: today },
    { id: 'A-2', category: 'service', code: 'filterAlert', destination: 'machine/' + machines[8].id, context: machines[8].id, day: today },
    { id: 'A-3', category: 'service', code: 'filterAlert', destination: 'ticket/' + tickets[1].id, context: machines[6].id, day: today },
    { id: 'A-4', category: 'machines', code: 'machineErrorAlert', destination: 'machine/' + machines[3].id, context: machines[3].id, day: offsetDay(today, -1) },
    { id: 'A-5', category: 'machines', code: 'waterServiceAlert', destination: 'machine/' + machines[0].id, context: machines[0].id, day: offsetDay(today, -1) },
    { id: 'A-6', category: 'machines', code: 'salesAlert', destination: 'analytics', context: machines[8].id, day: offsetDay(today, -1) },
    { id: 'A-7', category: 'payments', code: 'paymentAlert', destination: 'transaction/' + transactions.find(row => row.day === offsetDay(today, -1) && row.machineId === machines[0].id && row.payment === 'digital')!.id, day: offsetDay(today, -1) },
    { id: 'A-8', category: 'orders', code: 'orderAlert', destination: 'order/' + orders[1].id, day: offsetDay(today, -2) },
    { id: 'A-9', category: 'service', code: 'routineAlert', destination: 'service', day: offsetDay(today, -2) },
    { id: 'A-10', category: 'news', code: 'newsAlert', destination: 'announcement', day: offsetDay(today, -3) },
  ];
  if (menuTrial && market === 'KH') {
    // Keep original seed positions stable. Only the isolated trial omits legacy demo equipment.
    const fleet = machines.filter(machine => machine.kind !== 'other' && machine.kind !== 'noodle');
    const ids = new Set(fleet.map(machine => machine.id));
    return { machines: fleet, transactions: transactions.filter(row => ids.has(row.machineId)), orders, tickets, alerts };
  }
  return { machines, transactions, orders, tickets, alerts };
}

export function minuteLabel(minute: number) {
  return String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
}

export function recordedSales(rows: Transaction[], today: string, minute: number) {
  const cutoff = minuteLabel(minute);
  return rows.filter(row => row.day < today || (row.day === today && row.time <= cutoff));
}

export function total(rows: readonly Transaction[]) {
  return rows.reduce((sum, row) => {
    sum.gross += row.gross;
    sum.owner += row.owner;
    sum[row.payment] += row.gross;
    sum.count += 1;
    return sum;
  }, { gross: 0, owner: 0, cash: 0, digital: 0, count: 0 });
}
export function selectTransactions(rows: Transaction[], currency: Currency, dates: readonly [string, string], machineId?: string) {
  return rows.filter(row => row.currency === currency && row.day >= dates[0] && row.day <= dates[1] && (!machineId || row.machineId === machineId));
}
export function formatMoney(amount: number, currency: Currency) {
  if (currency === 'USD') return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(amount / 100);
  const suffix = { KHR: '៛', VND: '₫', LAK: '₭' }[currency];
  return new Intl.NumberFormat(currency === 'VND' ? 'vi-VN' : 'en-US').format(amount) + ' ' + suffix;
}
export function walletBalances(rows: Transaction[], today: string, currency: Currency, withdrawals: { currency: Currency; amount: number }[]) {
  const matching = rows.filter(row => row.currency === currency && row.day <= today);
  const settledRows = matching.filter(row => row.payment === 'digital' && row.day < today);
  const pending = matching.filter(row => row.payment === 'digital' && row.day === today).reduce((sum, row) => sum + row.owner, 0);
  const settled = settledRows.reduce((sum, row) => sum + row.owner, 0);
  const reserved = withdrawals.filter(row => row.currency === currency).reduce((sum, row) => sum + row.amount, 0);
  return { pending, settled, reserved, available: Math.max(0, settled - reserved), earnings: total(matching).owner, settledRows };
}
