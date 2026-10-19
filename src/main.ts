import './assets/main.css'
import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import PageHeader from './components/PageHeader.vue'
import SectionHeader from './components/SectionHeader.vue'
import Breadcrumb from './components/Breadcrumb.vue'
import AppButton from './components/AppButton.vue'

const app = createApp(App)
app.component('PageHeader', PageHeader)
app.component('SectionHeader', SectionHeader)
app.component('Breadcrumb', Breadcrumb)
app.component('AppButton', AppButton)
app.use(router)
app.mount('#app')
