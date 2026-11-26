import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './assets/main.css'

// Création et montage de l'application Vue
const app = createApp(App)

app.use(router)

app.mount('#app')