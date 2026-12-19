module.exports = {
  model: 'dashboard',
  name: 'Playlab 广场后台',
  menu: [
    {
      key: 'experiments',
      name: '实验广场管理',
      menuType: 'module',
      moduleType: 'schema',
      schemaConfig: {
        api: '/api/lab/manage',
        schema: {
          type: 'object',
          properties: {
            id: {
              type: 'string',
              label: '实验 ID',
              tableOption: { minWidth: 152, showOverflowTooltip: true },
              detailPanelOption: {},
            },
            title: {
              type: 'string',
              label: '实验标题',
              tableOption: { minWidth: 200, showOverflowTooltip: true },
              searchOption: { comType: 'input' },
              createFormOption: { comType: 'input' },
              editFormOption: { comType: 'input' },
              detailPanelOption: {},
            },
            subject: {
              type: 'string',
              label: '学科',
              tableOption: { width: 96 },
              searchOption: {
                comType: 'select',
                default: 'all',
                enumList: [
                  { label: '全部', value: 'all' },
                  { label: '数学', value: 'math' },
                  { label: '物理', value: 'physics' },
                  { label: '交通', value: 'traffic' },
                  { label: '经济', value: 'finance' },
                  { label: '历史', value: 'history' },
                  { label: '通识', value: 'science' },
                ],
              },
              createFormOption: {
                comType: 'select',
                enumList: [
                  { label: '数学', value: 'math' },
                  { label: '物理', value: 'physics' },
                  { label: '交通', value: 'traffic' },
                  { label: '经济', value: 'finance' },
                  { label: '历史', value: 'history' },
                  { label: '通识', value: 'science' },
                ],
              },
              editFormOption: {
                comType: 'select',
                enumList: [
                  { label: '数学', value: 'math' },
                  { label: '物理', value: 'physics' },
                  { label: '交通', value: 'traffic' },
                  { label: '经济', value: 'finance' },
                  { label: '历史', value: 'history' },
                  { label: '通识', value: 'science' },
                ],
              },
              detailPanelOption: {},
            },
            grade: {
              type: 'string',
              label: '适用年级',
              tableOption: { minWidth: 108 },
              createFormOption: { comType: 'input' },
              editFormOption: { comType: 'input' },
              detailPanelOption: {},
            },
            template: {
              type: 'string',
              label: '2.5D 模板',
              tableOption: { minWidth: 132 },
              detailPanelOption: {},
            },
            evalScore: {
              type: 'number',
              label: '校验分',
              tableOption: { width: 90 },
              detailPanelOption: {},
            },
            likes: {
              type: 'number',
              label: '点赞数',
              tableOption: { width: 90 },
              detailPanelOption: {},
            },
            featured: {
              type: 'string',
              label: '广场推荐',
              tableOption: { width: 100 },
              editFormOption: {
                comType: 'select',
                enumList: [
                  { label: '推荐', value: 'yes' },
                  { label: '普通', value: 'no' },
                ],
              },
              detailPanelOption: {},
            },
            prompt: {
              type: 'string',
              label: '原始题目/概念',
              tableOption: { minWidth: 220, showOverflowTooltip: true },
              editFormOption: { comType: 'input' },
              createFormOption: { comType: 'input' },
              detailPanelOption: {},
            },
            createdAt: {
              type: 'string',
              label: '创建时间',
              tableOption: { minWidth: 168 },
              detailPanelOption: {},
            },
          },
          required: ['title', 'subject'],
        },
        tableConfig: {
          headerButtons: [
            {
              label: '新建实验',
              eventKey: 'showComponent',
              eventOption: { comName: 'createForm' },
              type: 'primary',
              plain: true,
            },
          ],
          rowButtons: [
            {
              label: '详情',
              eventKey: 'showComponent',
              eventOption: { comName: 'detailPanel' },
              type: 'info',
            },
            {
              label: '编辑',
              eventKey: 'showComponent',
              eventOption: { comName: 'editForm' },
              type: 'warning',
            },
            {
              label: '删除',
              eventKey: 'remove',
              eventOption: {
                params: { id: 'schema::id' },
              },
              type: 'danger',
            },
          ],
        },
        searchConfig: {},
        componentConfig: {
          createForm: { title: '新建实验记录', saveBtnText: '保存' },
          editForm: { mainKey: 'id', title: '编辑实验', saveBtnText: '更新' },
          detailPanel: { mainKey: 'id', title: '实验详情' },
        },
      },
    },
  ],
};
