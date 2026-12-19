// 在线演示入口：先装好模拟后端，再挂载与正式版完全相同的实验室页面
import { createApp } from 'vue';
import './normalize.css';
import { installMockApi } from './mock-api.js';
import Lab from '../app/pages/lab/lab.vue';

installMockApi();
createApp(Lab).mount('#root');
