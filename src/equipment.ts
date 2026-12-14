import type { Equipment } from './workspaces.ts';
import type { PlanBusiness } from './setup-plan.ts';
import { consultation } from './setup-plan.ts';

// English, Khmer, Vietnamese, Lao. The three 5-second scenes use pitch, site and value.
// Keep setup requirements visible even if the viewer skips the clip.
type Copy = readonly [string, string, string, string];
type Product = { business: PlanBusiness; name: Copy; pitch: Copy; site: Copy; setup: Copy; value: Copy };
export const productText = {
  site: ['Where it works', 'ទីតាំងសមស្រប', 'Địa điểm phù hợp', 'ສະຖານທີ່ເໝາະສົມ'],
  setup: ['What to prepare', 'អ្វីដែលត្រូវរៀបចំ', 'Cần chuẩn bị', 'ສິ່ງທີ່ຕ້ອງກຽມ'],
  value: ['How to estimate sales', 'របៀបប៉ាន់ស្មានការលក់', 'Ước tính doanh thu', 'ວິທີຄາດຄະເນຍອດຂາຍ'],
  saving: ['What to track', 'អ្វីដែលត្រូវតាមដាន', 'Chỉ số cần theo dõi', 'ສິ່ງທີ່ຕ້ອງຕິດຕາມ'],
  watch: ['Watch video', 'មើលវីដេអូ', 'Xem video', 'ເບິ່ງວິດີໂອ'],
  details: ['Equipment details', 'ព័ត៌មានឧបករណ៍', 'Chi tiết thiết bị', 'ລາຍລະອຽດອຸປະກອນ'],
} as const satisfies Record<string, Copy>;

export const products: Record<Equipment, Product> = {
  water: {
    business: 'water',
    name: ['Water vending', 'ម៉ាស៊ីនលក់ទឹក', 'Máy bán nước', 'ຕູ້ຂາຍນ້ຳ'],
    pitch: [
      'Let neighbors refill their own bottles and pay by the liter.',
      'អតិថិជនអាចយកដបមកបំពេញទឹក និងបង់ប្រាក់តាមលីត្រ។',
      'Khách tự mang bình đến lấy nước và trả tiền theo lít.',
      'ລູກຄ້ານຳຂວດມາຕື່ມນ້ຳ ແລະ ຈ່າຍຕາມລິດ.',
    ],
    site: [
      'Neighborhood shops and apartment entrances with easy access for large bottles.',
      'មុខហាងក្នុងសហគមន៍ ឬច្រកចូលអគារដែលងាយយកធុងទឹកចេញចូល។',
      'Cửa hàng khu dân cư và lối vào chung cư thuận tiện cho người mang bình lớn.',
      'ໜ້າຮ້ານໃນຊຸມຊົນ ຫຼື ທາງເຂົ້າອາພາດເມັນທີ່ຂົນຖັງໄດ້ງ່າຍ.',
    ],
    setup: [
      'Check water supply, drainage, power and space to change filters.',
      'ពិនិត្យប្រភពទឹក បំពង់បង្ហូរ ភ្លើង និងកន្លែងប្តូរតម្រង។',
      'Kiểm tra nguồn nước, thoát nước, điện và chỗ thay lõi lọc.',
      'ກວດແຫຼ່ງນ້ຳ ທໍ່ລະບາຍ ໄຟຟ້າ ແລະ ບ່ອນປ່ຽນໄສ້ຕອງ.',
    ],
    value: [
      'Daily refills × liters per refill × price per liter.',
      'ចំនួនដងបំពេញក្នុងមួយថ្ងៃ × លីត្រម្តងៗ × តម្លៃក្នុងមួយលីត្រ។',
      'Số lượt mỗi ngày × số lít mỗi lượt × giá mỗi lít.',
      'ຈຳນວນຄັ້ງຕໍ່ມື້ × ລິດຕໍ່ຄັ້ງ × ລາຄາຕໍ່ລິດ.',
    ],
  },
  ice: {
    business: 'ice',
    name: ['Ice vending', 'ម៉ាស៊ីនលក់ទឹកកក', 'Máy bán đá', 'ຕູ້ຂາຍນ້ຳກ້ອນ'],
    pitch: [
      'Give food stalls and families a place to buy ice by weight, even before shops open.',
      'តូបអាហារ និងគ្រួសារអាចទិញទឹកកកតាមគីឡូ សូម្បីមុនហាងបើក។',
      'Quán ăn và hộ gia đình có thể mua đá theo cân ngay cả trước giờ mở cửa.',
      'ຮ້ານອາຫານ ແລະ ຄອບຄົວຊື້ນ້ຳກ້ອນຕາມນ້ຳໜັກໄດ້ກ່ອນຮ້ານເປີດ.',
    ],
    site: [
      'Market entrances, drink stalls and busy food streets.',
      'ច្រកចូលផ្សារ តូបភេសជ្ជៈ និងផ្លូវលក់អាហារ។',
      'Cổng chợ, quầy đồ uống và phố ẩm thực.',
      'ທາງເຂົ້າຕະຫຼາດ ຮ້ານເຄື່ອງດື່ມ ແລະ ຖະໜົນອາຫານ.',
    ],
    setup: [
      'Plan for water, drainage, power, airflow and cleaning access.',
      'រៀបចំទឹក បំពង់បង្ហូរ ភ្លើង ខ្យល់ចេញចូល និងកន្លែងសម្អាត។',
      'Chuẩn bị nước, thoát nước, điện, thông gió và chỗ vệ sinh máy.',
      'ກຽມນ້ຳ ທໍ່ລະບາຍ ໄຟຟ້າ ບ່ອນລະບາຍອາກາດ ແລະ ທຳຄວາມສະອາດ.',
    ],
    value: [
      'Kilograms sold per day × price per kilogram. Check morning demand first.',
      'គីឡូលក់ក្នុងមួយថ្ងៃ × តម្លៃក្នុងមួយគីឡូ។ ពិនិត្យតម្រូវការពេលព្រឹក។',
      'Số kg bán mỗi ngày × giá mỗi kg. Khảo sát nhu cầu buổi sáng trước.',
      'ກິໂລທີ່ຂາຍຕໍ່ມື້ × ລາຄາຕໍ່ກິໂລ. ກວດຄວາມຕ້ອງການຕອນເຊົ້າກ່ອນ.',
    ],
  },
  coffee: {
    business: 'cafe',
    name: ['Coffee vending', 'ម៉ាស៊ីនលក់កាហ្វេ', 'Máy bán cà phê', 'ຕູ້ຂາຍກາເຟ'],
    pitch: [
      'Serve drinks on demand. Customers choose a recipe and collect their cup.',
      'លក់ភេសជ្ជៈតាមតម្រូវការ។ អតិថិជនជ្រើសមុខភេសជ្ជៈ ហើយទទួលយកកែវ។',
      'Pha đồ uống theo yêu cầu. Khách chọn món rồi nhận ly tại máy.',
      'ຊົງຕາມສັ່ງ. ລູກຄ້າເລືອກເມນູແລ້ວຮັບຈອກທີ່ຕູ້.',
    ],
    site: [
      'Office lobbies, factory break areas and waiting rooms.',
      'សាលការិយាល័យ កន្លែងសម្រាករោងចក្រ និងបន្ទប់រង់ចាំ។',
      'Sảnh văn phòng, khu nghỉ ở nhà máy và phòng chờ.',
      'ຫ້ອງໂຖງສຳນັກງານ ບ່ອນພັກໂຮງງານ ແລະ ຫ້ອງລໍຖ້າ.',
    ],
    setup: [
      'Arrange power, water, cups, ingredients and a daily cleaning routine.',
      'រៀបចំភ្លើង ទឹក កែវ គ្រឿងផ្សំ និងកាលវិភាគសម្អាតប្រចាំថ្ងៃ។',
      'Chuẩn bị điện, nước, ly, nguyên liệu và lịch vệ sinh hằng ngày.',
      'ກຽມໄຟຟ້າ ນ້ຳ ຈອກ ວັດຖຸດິບ ແລະ ຕາຕະລາງລ້າງທຸກມື້.',
    ],
    value: [
      'Multiply cups sold by each drink’s price, then add the menu totals.',
      'គុណចំនួនកែវនឹងតម្លៃភេសជ្ជៈនីមួយៗ រួចបូកសរុប។',
      'Nhân số ly từng món với giá bán rồi cộng các món lại.',
      'ຄູນຈຳນວນຈອກກັບລາຄາແຕ່ລະເມນູ ແລ້ວບວກລວມ.',
    ],
  },
  wash: {
    business: 'wash',
    name: ['Self-service washer', 'ម៉ាស៊ីនបោកខោអាវ', 'Máy giặt tự phục vụ', 'ເຄື່ອງຊັກຜ້າ'],
    pitch: [
      'Customers load their laundry, pay for a cycle and return when it finishes.',
      'អតិថិជនដាក់សម្លៀកបំពាក់ បង់ប្រាក់តាមជុំ និងមកយកពេលបោករួច។',
      'Khách cho đồ vào máy, trả tiền theo lượt và quay lại khi giặt xong.',
      'ລູກຄ້າໃສ່ຜ້າ ຈ່າຍຕາມຮອບ ແລ້ວກັບມາຮັບເມື່ອຊັກແລ້ວ.',
    ],
    site: [
      'Dormitories, apartment blocks and existing laundries.',
      'អន្តេវាសិកដ្ឋាន អគារស្នាក់នៅ និងហាងបោកអ៊ុត។',
      'Ký túc xá, chung cư và tiệm giặt hiện có.',
      'ຫໍພັກ ອາພາດເມັນ ແລະ ຮ້ານຊັກຜ້າ.',
    ],
    setup: [
      'Check floor space, water, drainage and power. Leave room to load baskets.',
      'ពិនិត្យផ្ទៃកន្លែង ទឹក បំពង់បង្ហូរ និងភ្លើង។ ទុកកន្លែងដាក់កន្ត្រក។',
      'Kiểm tra diện tích, cấp thoát nước và điện. Chừa chỗ để giỏ đồ.',
      'ກວດພື້ນທີ່ ນ້ຳ ທໍ່ລະບາຍ ແລະ ໄຟຟ້າ. ເຜື່ອບ່ອນວາງກະຕ່າຜ້າ.',
    ],
    value: [
      'Paid cycles per washer × price per cycle × number of washers.',
      'ជុំបោកក្នុងមួយម៉ាស៊ីន × តម្លៃក្នុងមួយជុំ × ចំនួនម៉ាស៊ីន។',
      'Số lượt trả phí mỗi máy × giá mỗi lượt × số máy giặt.',
      'ຮອບທີ່ຈ່າຍຕໍ່ເຄື່ອງ × ລາຄາຕໍ່ຮອບ × ຈຳນວນເຄື່ອງ.',
    ],
  },
  detergent: {
    business: 'wash',
    name: ['Detergent vending', 'ម៉ាស៊ីនលក់សាប៊ូ', 'Máy bán nước giặt', 'ຕູ້ຂາຍນ້ຳຢາຊັກຜ້າ'],
    pitch: [
      'Sell a single dose of detergent right where customers start their wash.',
      'លក់សាប៊ូម្តងមួយកម្រិត នៅក្បែរម៉ាស៊ីនបោក។',
      'Bán lượng nước giặt vừa đủ một lần ngay cạnh máy giặt.',
      'ຂາຍນ້ຳຢາພໍຕໍ່ການຊັກໜຶ່ງຄັ້ງຢູ່ຂ້າງເຄື່ອງຊັກຜ້າ.',
    ],
    site: [
      'Beside washers in laundries or shared laundry rooms.',
      'ក្បែរម៉ាស៊ីនបោកក្នុងហាង ឬបន្ទប់បោកគក់រួម។',
      'Cạnh máy giặt tại tiệm hoặc phòng giặt chung.',
      'ຂ້າງເຄື່ອງຊັກຜ້າໃນຮ້ານ ຫຼື ຫ້ອງຊັກຜ້າລວມ.',
    ],
    setup: [
      'Allow power and refill access. Choose liquids for the three channels.',
      'រៀបចំភ្លើង និងកន្លែងបំពេញ។ ជ្រើសទឹកសាប៊ូសម្រាប់បីឆានែល។',
      'Chuẩn bị điện và chỗ châm thêm. Chọn dung dịch cho ba kênh.',
      'ກຽມໄຟແລະບ່ອນຕື່ມ. ເລືອກນ້ຳຢາສຳລັບສາມຊ່ອງ.',
    ],
    value: [
      'Wash cycles × share of customers buying detergent × average spend.',
      'ជុំបោក × ភាគរយអ្នកទិញសាប៊ូ × ចំណាយមធ្យម។',
      'Số lượt giặt × tỷ lệ khách mua nước giặt × số tiền trung bình.',
      'ຮອບຊັກ × ສັດສ່ວນຜູ້ຊື້ນ້ຳຢາ × ຍອດຊື້ສະເລ່ຍ.',
    ],
  },
  ev: {
    business: 'ev',
    name: ['EV charger', 'ស្ថានីយសាករថយន្ត', 'Trụ sạc xe điện', 'ຕູ້ສາກລົດໄຟຟ້າ'],
    pitch: [
      'Turn parking time into a charging session while drivers shop or eat.',
      'អតិថិជនអាចសាករថយន្តពេលចតទិញទំនិញ ឬញ៉ាំអាហារ។',
      'Khách sạc xe trong lúc mua sắm hoặc ăn uống.',
      'ລູກຄ້າສາກລົດໄດ້ລະຫວ່າງຊື້ເຄື່ອງ ຫຼື ກິນເຂົ້າ.',
    ],
    site: [
      'Cafés, car parks and rest stops where drivers stay a while.',
      'ហាងកាហ្វេ ចំណត និងកន្លែងឈប់សម្រាក។',
      'Quán cà phê, bãi đỗ xe và trạm dừng nghỉ.',
      'ຮ້ານກາເຟ ລານຈອດລົດ ແລະ ຈຸດພັກລົດ.',
    ],
    setup: [
      'Reserve a bay and have a qualified installer check power capacity and connector options.',
      'ទុកចំណត ហើយឱ្យអ្នកជំនាញពិនិត្យសមត្ថភាពភ្លើង និងក្បាលសាក។',
      'Dành chỗ đỗ và nhờ kỹ thuật viên kiểm tra công suất điện và loại đầu sạc.',
      'ກຽມບ່ອນຈອດ ໃຫ້ຊ່າງກວດກຳລັງໄຟ ແລະ ຫົວສາກ.',
    ],
    value: [
      'Charging sessions × average kWh delivered × price per kWh.',
      'ចំនួនដងសាក × kWh មធ្យម × តម្លៃក្នុងមួយ kWh។',
      'Số lượt sạc × số kWh trung bình × giá mỗi kWh.',
      'ຈຳນວນຄັ້ງສາກ × kWh ສະເລ່ຍ × ລາຄາຕໍ່ kWh.',
    ],
  },
  powerMeter: {
    business: 'custom',
    name: ['Smart electricity meter', 'កុងទ័រភ្លើងឆ្លាតវៃ', 'Công tơ điện thông minh', 'ມິເຕີໄຟຟ້າອັດສະລິຍະ'],
    pitch: [
      'See how much electricity a group of machines uses during business hours.',
      'មើលការប្រើភ្លើងរបស់ម៉ាស៊ីនមួយក្រុមក្នុងម៉ោងអាជីវកម្ម។',
      'Theo dõi lượng điện một nhóm máy dùng trong giờ hoạt động.',
      'ເບິ່ງໄຟຟ້າທີ່ກຸ່ມເຄື່ອງໃຊ້ໃນເວລາເປີດຮ້ານ.',
    ],
    site: [
      'Laundries, charging stations and multi-machine sites.',
      'ហាងបោកអ៊ុត ស្ថានីយសាក និងទីតាំងមានម៉ាស៊ីនច្រើន។',
      'Tiệm giặt, trạm sạc và nơi có nhiều máy.',
      'ຮ້ານຊັກຜ້າ ສະຖານີສາກ ແລະ ຈຸດທີ່ມີຫຼາຍເຄື່ອງ.',
    ],
    setup: [
      'List the machines to monitor and arrange an electrical site survey.',
      'រាយបញ្ជីម៉ាស៊ីន ហើយណាត់អ្នកជំនាញពិនិត្យប្រព័ន្ធភ្លើង។',
      'Liệt kê máy cần theo dõi và hẹn khảo sát hệ thống điện.',
      'ລະບຸເຄື່ອງທີ່ຈະຕິດຕາມ ແລ້ວນັດຊ່າງສຳຫຼວດໄຟຟ້າ.',
    ],
    value: [
      'Compare kWh used per paid cycle across busy and quiet days.',
      'ប្រៀបធៀប kWh ក្នុងមួយជុំរវាងថ្ងៃភ្ញៀវច្រើន និងតិច។',
      'So sánh kWh mỗi lượt trả phí giữa ngày đông và vắng khách.',
      'ທຽບ kWh ຕໍ່ຮອບທີ່ຈ່າຍເງິນ ໃນມື້ທີ່ຄົນຫຼາຍ ແລະ ຄົນໜ້ອຍ.',
    ],
  },
  waterMeter: {
    business: 'custom',
    name: ['Smart water meter', 'កុងទ័រទឹកឆ្លាតវៃ', 'Đồng hồ nước thông minh', 'ມິເຕີນ້ຳອັດສະລິຍະ'],
    pitch: [
      'Compare incoming water with sales to spot unusual changes in usage.',
      'ប្រៀបធៀបទឹកចូលនឹងការលក់ ដើម្បីរកការប្រើប្រាស់ខុសធម្មតា។',
      'So sánh lượng nước đầu vào với doanh số để nhận ra mức dùng bất thường.',
      'ທຽບນ້ຳເຂົ້າກັບຍອດຂາຍເພື່ອສັງເກດການໃຊ້ທີ່ຜິດປົກກະຕິ.',
    ],
    site: [
      'Water refill kiosks, laundries and car washes.',
      'ទូលក់ទឹក ហាងបោកអ៊ុត និងហាងលាងឡាន។',
      'Điểm bán nước, tiệm giặt và tiệm rửa xe.',
      'ຈຸດຂາຍນ້ຳ ຮ້ານຊັກຜ້າ ແລະ ຮ້ານລ້າງລົດ.',
    ],
    setup: [
      'Identify the water line and confirm meter fit and access with an installer.',
      'កំណត់បំពង់ទឹក ហើយឱ្យអ្នកដំឡើងពិនិត្យទំហំ និងទីតាំង។',
      'Xác định đường nước và nhờ thợ kiểm tra kích thước, vị trí lắp.',
      'ກຳນົດທໍ່ນ້ຳ ໃຫ້ຊ່າງກວດຂະໜາດ ແລະ ບ່ອນຕິດຕັ້ງ.',
    ],
    value: [
      'Track liters used per refill or wash and compare week by week.',
      'តាមដានលីត្រប្រើក្នុងមួយដង ហើយប្រៀបធៀបរាល់សប្តាហ៍។',
      'Theo dõi số lít mỗi lần lấy nước hoặc giặt rửa và so sánh từng tuần.',
      'ຕິດຕາມຈຳນວນລິດຕໍ່ຄັ້ງ ແລະ ທຽບແຕ່ລະອາທິດ.',
    ],
  },
};
export const hardware = Object.keys(products) as Equipment[];

export function equipmentRequest(id: Equipment, quantity: number, note: string, day: string) {
  return consultation(products[id].business, { [id]: quantity }, note, day);
}
