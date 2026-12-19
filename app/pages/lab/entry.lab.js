import boot from '$elpisBoot';
import lab from './lab.vue';

// 标签页图标换成 Playlab 自己的（烧瓶 + 播放键），与官网、在线演示一致
const ICON =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23a78bfa'/%3E%3Cg fill='none' stroke='%23170b33' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M12.6 6.6h6.8'/%3E%3Cpath d='M14 6.6v6.1L8.4 22.4a2.1 2.1 0 0 0 1.8 3.2h11.6a2.1 2.1 0 0 0 1.8-3.2L18 12.7V6.6'/%3E%3C/g%3E%3Cpath d='M14.1 16.9v5.4a.6.6 0 0 0 .9.5l4.5-2.7a.6.6 0 0 0 0-1l-4.5-2.7a.6.6 0 0 0-.9.5z' fill='%23170b33'/%3E%3C/svg%3E";
document.querySelectorAll('link[rel~="icon"]').forEach((el) => el.remove());
const link = document.createElement('link');
link.rel = 'icon';
link.type = 'image/svg+xml';
link.href = ICON;
document.head.appendChild(link);

boot(lab);
