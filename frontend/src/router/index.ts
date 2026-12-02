import { createRouter, createWebHistory } from 'vue-router'

import Overview from '@/views/Overview.vue'
import WorkbenchView from '@/views/WorkbenchView.vue'
import HeightRoundPanel from '@/components/height/HeightRoundPanel.vue'
import PhotoTodoPanel from '@/components/height/PhotoTodoPanel.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'overview', component: Overview },
    { path: '/height-round', name: 'height-round', component: HeightRoundPanel },
    { path: '/photo-evidence', name: 'photo-evidence', component: PhotoTodoPanel },
    { path: '/:moduleKey', name: 'module', component: WorkbenchView, props: true },
  ],
})

export default router
