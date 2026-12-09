import { createApp } from 'vue';
import App from './App.vue';
import './styles/main.css';

/** 应用根实例，挂载到页面的 #app 节点 */
const app = createApp(App);
app.mount('#app');
