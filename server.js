process.env.IP = process.env.IP || '127.0.0.1';
process.env.PORT = process.env.PORT || '8081';
process.env._ENV = process.env._ENV || (process.argv.includes('--dev') ? 'local' : 'production');

const { serverStart } = require('@fsiaonma/elpis');

const HOME_PAGE = '/view/dashboard/knowledge-bases?proj_key=workspace&key=knowledgeBases';

serverStart({
  name: 'Elpis Eval',
  homePage: HOME_PAGE,
  locale: 'en',
})
  .then(() => {
    console.log(`\nElpis Eval is ready: http://${process.env.IP}:${process.env.PORT}${HOME_PAGE}\n`);
  })
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });