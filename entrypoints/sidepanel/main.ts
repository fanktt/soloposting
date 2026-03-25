import { createApp } from 'vue'
import { applyTheme, getTheme } from '@/services/themeService'
import App from './App.vue'
import './style.css'

getTheme().then(applyTheme)
createApp(App).mount('#app')
