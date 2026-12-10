// 錄影檔之 YouTube（不公開）網址對照：檔名 → 影片 ID（youtu.be/ 之後那段）。
// 未填 ID 之影片，文件改以雲端資料夾路徑引用。
const YT = {
  'E2E-S1-系統後台管理流程.webm': '1g9AoX7pb5Y',
  'E2E-S2-完整補習班營運循環.webm': 'e3vNx5WVlVU',
  'E2E-S3-學年轉換流程.webm': '51ACOf1t4jY',
  'IT-SW-01-分部與帳號權限.webm': '6pm5Um4d8mo',
  'IT-SW-02-主檔學生與學費試算.webm': '0iTU_1vNpIA',
  'IT-SW-03-老師加薪與時薪試算.webm': 'NUfniqElMXo',
  'IT-SW-04-繳費單收款與課程額度.webm': 'l1dym0dTLYA',
  'IT-SW-05-排課課表與點名.webm': 'BGHOjQbQRNs',
  'IT-SW-06-學年轉換.webm': 'rIdOlDhNr3I',
  'IT-SW-07-繳費單分部與家長通知.webm': 'uUo2rh7CGKA',
  'IT-SW-補習班營運主流程-階段0至5.webm': '',
};

const SCENE_FILE = {
  'E2E-S1': 'E2E-S1-系統後台管理流程.webm',
  'E2E-S2': 'E2E-S2-完整補習班營運循環.webm',
  'E2E-S3': 'E2E-S3-學年轉換流程.webm',
};

const seconds = (mmss) => {
  const [m, s] = mmss.split(':').map(Number);
  return m * 60 + s;
};

function ytUrl(file, mmss) {
  if (!(file in YT)) throw new Error(`videos-yt.js 沒有此影片：${file}`);
  const id = YT[file];
  if (!id) return null;
  return `https://youtu.be/${id}${mmss ? `?t=${seconds(mmss)}` : ''}`;
}

const hasYt = (file) => Boolean(ytUrl(file));

// 可點之連結文字；沒有 YouTube 網址時回傳純文字
function ytLink(file, text, mmss) {
  const url = ytUrl(file, mmss);
  return url ? `{{url:${url}|${text}}}` : text;
}

// 「E2E-Sx 情境影片 m:ss 起」中之每個時間點改成跳到該時間之連結
function linkSceneTimes(text) {
  return text.replace(/(E2E-S[123]) 情境影片 ((?:(?!E2E-S|；).)*)/g, (_, scene, rest) =>
    `${scene} 情境影片 ${rest.replace(/(\d+:\d\d) 起/g, (m, t) => ytLink(SCENE_FILE[scene], `${t} 起`, t))}`,
  );
}

module.exports = { YT, SCENE_FILE, ytUrl, hasYt, ytLink, linkSceneTimes };
