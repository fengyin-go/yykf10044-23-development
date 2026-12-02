import { createApp } from 'vue'

import App from './App.vue'
import router from './router'
import { bootstrapHeightRound } from '@/api/height-service'
import './styles/global.css'

// 播种测高续办场景，并把 N6 缺证待办同步进现场拍照模块。
bootstrapHeightRound()

const app = createApp(App)
app.use(router)
app.mount('#app')
