module.exports = {
  model: 'dashboard',
  name: 'Elpis Eval',
  menu: [
    {
      key: 'workbench',
      name: 'Evaluation Workbench',
      menuType: 'module',
      moduleType: 'custom',
      customConfig: { path: '/workbench' },
    },
    {
      key: 'knowledgeBases',
      name: 'Knowledge Bases',
      menuType: 'module',
      moduleType: 'custom',
      customConfig: { path: '/knowledge-bases' },
    },
  ],
};
