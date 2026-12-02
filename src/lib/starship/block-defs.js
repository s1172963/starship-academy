// Custom "combat command" block definitions and toolbox for the Starship
// Academy workspace. Bilingual labels: English primary + Chinese subtitle.

const COMBAT = {
    primary: '#7C5CBF',
    secondary: '#6B4DAF',
    tertiary: '#5A3F9F',
    quaternary: '#7C5CBF'
};
const FLOW = {
    primary: '#FFAB19',
    secondary: '#EC9C13',
    tertiary: '#CF8B17',
    quaternary: '#FFAB19'
};

const colourFields = c => ({
    colour: c.primary,
    colourSecondary: c.secondary,
    colourTertiary: c.tertiary,
    colourQuaternary: c.quaternary
});

const numShadow = name => ({type: 'input_value', name});

export const blockJson = [
    {
        type: 'starship_flight',
        message0: '★ Cinematic Flight 星舰试飞',
        ...colourFields(COMBAT),
        extensions: ['shape_hat'],
        nextStatement: null
    },
    {
        type: 'starship_start',
        message0: '▶ Game Start 游戏开始',
        ...colourFields(COMBAT),
        extensions: ['shape_hat'],
        nextStatement: null
    },
    {
        type: 'starship_move_forward',
        message0: 'Move forward %1 steps · 前进',
        args0: [numShadow('DISTANCE')],
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_move_backward',
        message0: 'Move back %1 steps · 后退',
        args0: [numShadow('DISTANCE')],
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_jump',
        message0: 'Jump 跳跃',
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_dash',
        message0: 'Dash 冲刺',
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_light_punch',
        message0: 'Light punch 轻拳',
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_heavy_punch',
        message0: 'Heavy punch 重拳',
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_kick',
        message0: 'Kick 腿击',
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_hammer_throw',
        message0: 'Throw hammer 投掷雷神之锤',
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_lightning',
        message0: 'Lightning 闪电攻击',
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_block',
        message0: 'Block 格挡',
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_dodge',
        message0: 'Dodge 闪避',
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_combo',
        message0: 'Combo 连招组合 %1',
        args0: [{type: 'input_statement', name: 'MOVES'}],
        ...colourFields(COMBAT),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_wait',
        message0: 'Wait %1 seconds · 等待',
        args0: [numShadow('SECONDS')],
        ...colourFields(FLOW),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_repeat',
        message0: 'Repeat %1 times · 重复执行 %2',
        args0: [
            numShadow('TIMES'),
            {type: 'input_statement', name: 'DO'}
        ],
        ...colourFields(FLOW),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_forever',
        message0: 'Repeat forever 重复执行（直到停止） %1',
        args0: [{type: 'input_statement', name: 'DO'}],
        ...colourFields(FLOW),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_if_touching',
        message0: 'If touching foe 如果碰到对手那么 %1',
        args0: [{type: 'input_statement', name: 'DO'}],
        ...colourFields(FLOW),
        previousStatement: null,
        nextStatement: null
    },
    {
        type: 'starship_if_opponent_blocking',
        message0: 'If foe blocking 如果对方在格挡那么 %1',
        args0: [{type: 'input_statement', name: 'DO'}],
        ...colourFields(FLOW),
        previousStatement: null,
        nextStatement: null
    }
];

const num = (name, v) =>
    `<value name="${name}"><shadow type="math_number"><field name="NUM">${v}</field></shadow></value>`;

export const buildToolbox = () => `
<xml id="toolbox" style="display:none">
  <category name="Combat 战斗" colour="${COMBAT.primary}" secondaryColour="${COMBAT.tertiary}">
    <block type="starship_flight"></block>
    <block type="starship_start"></block>
    <sep gap="28"/>
    <block type="starship_move_forward">${num('DISTANCE', 60)}</block>
    <block type="starship_move_backward">${num('DISTANCE', 60)}</block>
    <block type="starship_jump"></block>
    <block type="starship_dash"></block>
    <sep gap="28"/>
    <block type="starship_light_punch"></block>
    <block type="starship_heavy_punch"></block>
    <block type="starship_kick"></block>
    <block type="starship_hammer_throw"></block>
    <block type="starship_lightning"></block>
    <sep gap="28"/>
    <block type="starship_block"></block>
    <block type="starship_dodge"></block>
  </category>
  <category name="Combo 连招" colour="${COMBAT.primary}" secondaryColour="${COMBAT.tertiary}">
    <block type="starship_combo"></block>
  </category>
  <category name="Control 控制" colour="${FLOW.primary}" secondaryColour="${FLOW.tertiary}">
    <block type="starship_wait">${num('SECONDS', 1)}</block>
    <block type="starship_repeat">${num('TIMES', 3)}</block>
    <block type="starship_forever"></block>
    <sep gap="28"/>
    <block type="starship_if_touching"></block>
    <block type="starship_if_opponent_blocking"></block>
  </category>
</xml>`;
