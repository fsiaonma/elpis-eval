module.exports = {
  model: 'dashboard',
  name: 'Elpis Eval',
  menu: [
    {
      key: 'knowledgeBases',
      name: 'Knowledge Bases',
      menuType: 'module',
      moduleType: 'custom',
      customConfig: { path: '/knowledge-bases' },
    },
  ],
};
