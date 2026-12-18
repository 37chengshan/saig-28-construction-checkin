export type SiteStatus = 'pending' | 'done' | 'missing' | 'mismatch'
export interface Site {
  id: string
  name: string
  zone: string
  worker: string
  due: string
  checks: string[]
  reference: string
}
export const sites: Site[] = [
  { id: 'A-01', name: '主入口签到背板', zone: 'A 厅入口', worker: '陈师傅', due: '10:30', checks: ['主题背板', '签到桌', '指引牌'], reference: '/references/backdrop.svg' },
  { id: 'A-02', name: '导师席桌牌', zone: 'A 厅后排', worker: '陈师傅', due: '11:00', checks: ['6 席桌牌', '答疑指引'], reference: '/references/desk.svg' },
  { id: 'A-03', name: '作品展示屏', zone: 'A 厅左侧', worker: '王师傅', due: '11:30', checks: ['显示屏', '投屏线', '作品页'], reference: '/references/screen.svg' },
  { id: 'A-04', name: '订单墙', zone: 'A 厅右侧', worker: '王师傅', due: '12:00', checks: ['34 张订单卡', '分值标签'], reference: '/references/wall.svg' },
  { id: 'B-01', name: '入口导视组合', zone: 'B 厅入口', worker: '李师傅', due: '10:30', checks: ['入口背板', '方向导视', '迎宾台'], reference: '/references/backdrop.svg' },
  { id: 'B-02', name: '导师答疑区', zone: 'B 厅后排', worker: '李师傅', due: '11:00', checks: ['桌椅', '导师桌牌', '插座'], reference: '/references/desk.svg' },
  { id: 'B-03', name: '路演舞台', zone: 'B 厅中央', worker: '赵师傅', due: '13:00', checks: ['舞台地毯', '话筒', '返看屏'], reference: '/references/screen.svg' },
  { id: 'B-04', name: '灯光吊点', zone: 'B 厅顶部', worker: '赵师傅', due: '13:30', checks: ['面光灯', '安全绳', '配电箱'], reference: '/references/light.svg' },
  { id: 'C-01', name: '市集摊位 01', zone: '外场东侧', worker: '周师傅', due: '14:00', checks: ['门头', '展台', '价目牌'], reference: '/references/booth.svg' },
  { id: 'C-02', name: '市集摊位 02', zone: '外场东侧', worker: '周师傅', due: '14:30', checks: ['门头', '展台', '价目牌'], reference: '/references/booth.svg' },
  { id: 'C-03', name: '休息区', zone: '外场西侧', worker: '王师傅', due: '15:00', checks: ['桌椅', '遮阳伞', '饮水点'], reference: '/references/rest.svg' },
  { id: 'C-04', name: '物料存放点', zone: '外场后场', worker: '王师傅', due: '15:30', checks: ['分区标签', '灭火器', '防雨布'], reference: '/references/storage.svg' },
]
