import './styles/playlab-admin.css';
import boot from '$elpisPages/boot.js';
import dashboard from '$elpisPages/dashboard/dashboard.vue';
import businessDashboardRouterConfig from '$businessDashboardRouterConfig';

const routes = [];

routes.push({
	path: '/view/dashboard/iframe',
	component: () => import('$elpisPages/dashboard/complex-view/iframe-view/iframe-view.vue'),
});
routes.push({
	path: '/view/dashboard/schema',
	component: () => import('$elpisPages/dashboard/complex-view/schema-view/schema-view.vue'),
});

const siderRoutes = [{
	path: 'iframe',
	component: () => import('$elpisPages/dashboard/complex-view/iframe-view/iframe-view.vue'),
}, {
	path: 'schema',
	component: () => import('$elpisPages/dashboard/complex-view/schema-view/schema-view.vue'),
}];

routes.push({
	path: '/view/dashboard/sider',
	component: () => import('$elpisPages/dashboard/complex-view/sider-view/sider-view.vue'),
	children: siderRoutes,
});

if (typeof businessDashboardRouterConfig === 'function') {
	businessDashboardRouterConfig({ routes, siderRoutes });
}

routes.push({
	path: '/view/dashboard/sider/:chapters+',
	component: () => import('$elpisPages/dashboard/complex-view/sider-view/sider-view.vue'),
});

boot(dashboard, { routes });