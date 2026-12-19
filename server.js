if (!process.env.PORT) {
  process.env.PORT = '8031';
}

const { serverStart } = require('@fsiaonma/elpis');

serverStart({
  name: 'Playlab · 万物互动实验室',
  homePage: '/view/lab',
});
