import type { Lang } from './models.ts';

const authText = {
  login: 'Sign in|ចូលគណនី|Đăng nhập|ເຂົ້າລະບົບ',
  create: 'Create account|បង្កើតគណនី|Tạo tài khoản|ສ້າງບັນຊີ',
  recover: 'Forgot password?|ភ្លេចពាក្យសម្ងាត់?|Quên mật khẩu?|ລືມລະຫັດຜ່ານ?',
  verify: 'Verify phone number|ផ្ទៀងផ្ទាត់លេខទូរសព្ទ|Xác minh số điện thoại|ຢືນຢັນເບີໂທ',
  reset: 'Reset password|កំណត់ពាក្យសម្ងាត់ឡើងវិញ|Đặt lại mật khẩu|ຕັ້ງລະຫັດໃໝ່',
  phone: 'Phone number|លេខទូរសព្ទ|Số điện thoại|ເບີໂທລະສັບ',
  country: 'Country|ប្រទេស|Quốc gia|ປະເທດ',
  password: 'Password|ពាក្យសម្ងាត់|Mật khẩu|ລະຫັດຜ່ານ',
  newPass: 'New password|ពាក្យសម្ងាត់ថ្មី|Mật khẩu mới|ລະຫັດໃໝ່',
  confirm: 'Confirm password|បញ្ជាក់ពាក្យសម្ងាត់|Xác nhận mật khẩu|ຢືນຢັນລະຫັດ',
  show: 'Show password|បង្ហាញពាក្យសម្ងាត់|Hiện mật khẩu|ສະແດງລະຫັດ',
  hide: 'Hide password|លាក់ពាក្យសម្ងាត់|Ẩn mật khẩu|ເຊື່ອງລະຫັດ',
  agree: 'I have read and accept the|ខ្ញុំបានអាន និងយល់ព្រមតាម|Tôi đã đọc và đồng ý với|ຂ້ອຍໄດ້ອ່ານ ແລະ ຍອມຮັບ',
  terms: 'Terms & Conditions|លក្ខខណ្ឌប្រើប្រាស់|Điều khoản sử dụng|ເງື່ອນໄຂການໃຊ້',
  and: 'and|និង|và|ແລະ',
  privacy: 'Privacy Policy|គោលការណ៍ឯកជនភាព|Chính sách bảo mật|ນະໂຍບາຍຄວາມສ່ວນຕົວ',
  demo: 'Try demo|សាកល្បង|Dùng thử|ລອງໃຊ້',
  warning:
    'Demo only. Use a test phone number and a password you don’t use elsewhere.|គំរូសាកល្បង។ ប្រើលេខទូរសព្ទសាកល្បង និងពាក្យសម្ងាត់ដែលមិនប្រើនៅកន្លែងផ្សេង។|Bản thử nghiệm. Dùng số điện thoại mẫu và mật khẩu chưa dùng ở nơi khác.|ສະບັບທົດລອງ. ໃຊ້ເບີທົດລອງ ແລະ ລະຫັດທີ່ບໍ່ໃຊ້ຢູ່ບ່ອນອື່ນ.',
  send: 'Get verification code|ទទួលលេខកូដផ្ទៀងផ្ទាត់|Nhận mã xác minh|ຮັບລະຫັດຢືນຢັນ',
  resend: 'Resend code|ផ្ញើកូដម្តងទៀត|Gửi lại mã|ສົ່ງລະຫັດໃໝ່',
  code: '6-digit code|លេខកូដ ៦ ខ្ទង់|Mã gồm 6 chữ số|ລະຫັດ 6 ຕົວເລກ',
  testCode: 'Demo OTP · No SMS sent|OTP សាកល្បង · គ្មានសារ SMS|OTP mẫu · Không gửi SMS|OTP ທົດລອງ · ບໍ່ສົ່ງ SMS',
  back: 'Back to sign in|ត្រឡប់ទៅចូលគណនី|Quay lại đăng nhập|ກັບໄປເຂົ້າລະບົບ',
  edit: 'Edit phone number|កែលេខទូរសព្ទ|Sửa số điện thoại|ແກ້ໄຂເບີໂທ',
  success:
    'Password updated. Sign in with your new password.|បានប្តូរពាក្យសម្ងាត់។ សូមចូលដោយប្រើពាក្យសម្ងាត់ថ្មី។|Đã cập nhật. Hãy đăng nhập bằng mật khẩu mới.|ປ່ຽນລະຫັດແລ້ວ. ໃຊ້ລະຫັດໃໝ່ເຂົ້າລະບົບ.',
  invalid:
    'Check the country and phone number.|ពិនិត្យប្រទេស និងលេខទូរសព្ទ។|Kiểm tra quốc gia và số điện thoại.|ກວດປະເທດ ແລະ ເບີໂທ.',
  consent:
    'Please accept both policies to continue.|សូមយល់ព្រមទាំងពីរដើម្បីបន្ត។|Vui lòng đồng ý với cả hai chính sách.|ກະລຸນາຍອມຮັບທັງສອງນະໂຍບາຍ.',
  wrong:
    'Incorrect number or password.|លេខទូរសព្ទ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ។|Sai số điện thoại hoặc mật khẩu.|ເບີໂທ ຫຼື ລະຫັດບໍ່ຖືກ.',
  weak: 'Use at least 8 characters.|ប្រើយ៉ាងតិច ៨ តួអក្សរ។|Dùng ít nhất 8 ký tự.|ໃຊ້ຢ່າງໜ້ອຍ 8 ຕົວອັກສອນ.',
  mismatch: 'Passwords do not match.|ពាក្យសម្ងាត់មិនដូចគ្នា។|Mật khẩu không khớp.|ລະຫັດບໍ່ກົງກັນ.',
  exists:
    'This number is registered on this device. Sign in instead.|លេខនេះបានចុះឈ្មោះរួចហើយ។ សូមចូលគណនី។|Số này đã đăng ký trên thiết bị. Hãy đăng nhập.|ເບີນີ້ລົງທະບຽນແລ້ວ. ກະລຸນາເຂົ້າລະບົບ.',
  unknown:
    'No test account for this number in this browser.|គ្មានគណនីសាកល្បងសម្រាប់លេខនេះក្នុងកម្មវិធីរុករកនេះ។|Trình duyệt này chưa có tài khoản thử cho số này.|ບໍ່ພົບບັນຊີທົດລອງຂອງເບີນີ້ໃນບຣາວເຊີນີ້.',
  badCode: 'Incorrect code. Try again.|កូដមិនត្រឹមត្រូវ។ សូមព្យាយាមម្ដងទៀត។|Mã không đúng. Hãy thử lại.|ລະຫັດບໍ່ຖືກ. ລອງໃໝ່.',
  expired:
    'Verification expired. Request a new code.|កូដផុតកំណត់។ ស្នើកូដថ្មី។|Mã hết hạn. Hãy yêu cầu mã mới.|ລະຫັດໝົດອາຍຸ. ຂໍລະຫັດໃໝ່.',
  locked:
    'Too many attempts. Request a new code.|សាកច្រើនដងពេក។ ស្នើកូដថ្មី។|Đã thử quá nhiều lần. Yêu cầu mã mới.|ລອງຫຼາຍເທື່ອແລ້ວ. ຂໍລະຫັດໃໝ່.',
  storage:
    'Account storage unavailable. Try another browser.|មិនអាចរក្សាទុកបាន។ សូមប្រើកម្មវិធីរុករកផ្សេង។|Không thể lưu tài khoản. Thử trình duyệt khác.|ບັນທຶກບໍ່ໄດ້. ລອງບຣາວເຊີອື່ນ.',
  termsText:
    'This preview is for testing with fictional data. Sales, payments, orders, consultations and machine controls are simulated. No purchases or service contracts are created here. Use test details only.|គំរូនេះប្រើសម្រាប់សាកល្បងជាមួយទិន្នន័យគំរូ។ ការលក់ ការទូទាត់ ការបញ្ជាទិញ ការពិគ្រោះ និងការគ្រប់គ្រងម៉ាស៊ីនជាការសាកល្បង។ គ្មានការទិញ ឬកិច្ចសន្យាពិតទេ។ ប្រើព័ត៌មានសាកល្បងតែប៉ុណ្ណោះ។|Chỉ dùng dữ liệu mẫu để thử nghiệm. Doanh số, thanh toán, đơn hàng, tư vấn và điều khiển máy đều được mô phỏng. Không phát sinh giao dịch mua hay hợp đồng thật.|ໃຊ້ຂໍ້ມູນຕົວຢ່າງເພື່ອທົດລອງ. ການຂາຍ ການຈ່າຍ ການສັ່ງ ການປຶກສາ ແລະ ການຄວບຄຸມເຄື່ອງແມ່ນການຈຳລອງ. ບໍ່ມີການຊື້ ຫຼື ສັນຍາຈິງ.',
  privacyText:
    'This browser stores the test phone number, a salted password hash, consent and account activity. Demo codes appear on screen. Anyone using this browser can reset a test password. Clear site data to remove local records. Social links open external services.|កម្មវិធីរុករករក្សាលេខទូរសព្ទសាកល្បង ហាសពាក្យសម្ងាត់ ការយល់ព្រម និងសកម្មភាព។ កូដបង្ហាញលើអេក្រង់។ អ្នកប្រើកម្មវិធីរុករកនេះអាចកំណត់ពាក្យសម្ងាត់ឡើងវិញ។ លុបទិន្នន័យគេហទំព័រដើម្បីលុបកំណត់ត្រា។ តំណបើកសេវាខាងក្រៅ។|Trình duyệt lưu số mẫu, mã băm mật khẩu có muối, sự đồng ý và hoạt động. Mã hiện trên màn hình. Ai dùng trình duyệt này cũng có thể đặt lại mật khẩu thử. Xóa dữ liệu trang để xóa bản ghi. Liên kết mở dịch vụ bên ngoài.|ບຣາວເຊີເກັບເບີທົດລອງ ຄ່າແຮຊລະຫັດ ການຍອມຮັບ ແລະ ກິດຈະກຳ. ລະຫັດສະແດງໃນຈໍ. ຜູ້ໃຊ້ບຣາວເຊີນີ້ສາມາດຕັ້ງລະຫັດໃໝ່. ລຶບຂໍ້ມູນເວັບເພື່ອລຶບບັນທຶກ. ລິ້ງເປີດບໍລິການພາຍນອກ.',
};
export function authWords(lang: Lang) {
  const index = { en: 0, km: 1, vi: 2, lo: 3 }[lang];
  return (key: string) =>
    (Object.hasOwn(authText, key) ? authText[key as keyof typeof authText] : authText.storage).split('|')[index];
}
