// Two loadable example programs shown in the teaching panel.
// Each is a full scratch-blocks workspace XML fragment.
// Both are tuned to fight all the way to a KO so students watch the full
// dazzling combat sequence from start to finish.
//
// NB: a block's <next>, <value> and <statement> must be nested *inside* the
// block element. The helpers below build strictly valid XML.

const BLOCK = (type, opts = {}) => {
    const {valueName, value, statementName, statement, next} = opts;
    const parts = [];
    if (valueName != null) {
        parts.push(`<value name="${valueName}"><shadow type="math_number"><field name="NUM">${value}</field></shadow></value>`);
    }
    if (statementName != null) {
        parts.push(`<statement name="${statementName}">${statement || ''}</statement>`);
    }
    if (next) parts.push(`<next>${next}</next>`);
    return `<block type="${type}">${parts.join('')}</block>`;
};

// Linear chain: a -> b -> c, with an optional trailing `next`.
const chain = (types, tail = '') => types.reduceRight((acc, t) => BLOCK(t, {next: acc}), tail);

const moveForward = (dist, next = '') => BLOCK('starship_move_forward', {valueName: 'DISTANCE', value: dist, next});
const wait = (sec, next = '') => BLOCK('starship_wait', {valueName: 'SECONDS', value: sec, next});
const combo = (moves, next = '') => BLOCK('starship_combo', {statementName: 'MOVES', statement: chain(moves), next});

export const simpleDemo = {
    id: 'simple',
    nameEn: 'Simple Sample',
    nameZh: '简单示例',
    name: 'Simple Sample 简单示例',
    description: 'Approach, land a melee chain, then loop hammer throws + lightning to finish the foe. ｜ 靠近打近身连招，再循环投锤 + 闪电收尾 KO。',
    xml: `
<xml>
  ${BLOCK('starship_start', {
      next: moveForward(300,
          BLOCK('starship_combo', {
              statementName: 'MOVES',
              statement: chain(['starship_light_punch', 'starship_light_punch', 'starship_heavy_punch', 'starship_kick']),
              next: BLOCK('starship_repeat', {
                  valueName: 'TIMES', value: 5,
                  statementName: 'DO',
                  statement: chain(['starship_hammer_throw'],
                      wait(0.5, chain(['starship_lightning'], wait(0.5, '')))
                  )
              })
          })
      )
  })}
</xml>`
};

export const advancedDemo = {
    id: 'advanced',
    nameEn: 'Advanced KO Combo',
    nameZh: '进阶 KO 连招',
    name: 'Advanced KO Combo 进阶 KO 连招',
    description: 'Loop a full combo, throw the hammer, call lightning, and react when the foe blocks — a cinematic duel to the KO. ｜ 循环连招 + 投锤 + 闪电，并在对手格挡时变招，华丽 KO。',
    xml: `
<xml>
  ${BLOCK('starship_start', {
      next: moveForward(320,
          BLOCK('starship_dash', {
              next: BLOCK('starship_repeat', {
                  valueName: 'TIMES', value: 4,
                  statementName: 'DO',
                  statement: combo(
                      ['starship_light_punch', 'starship_light_punch', 'starship_heavy_punch', 'starship_kick'],
                      chain(['starship_hammer_throw', 'starship_lightning'])
                  ),
                  next: BLOCK('starship_if_opponent_blocking', {
                      statementName: 'DO',
                      statement: chain(['starship_heavy_punch', 'starship_kick']),
                      next: BLOCK('starship_block', {
                          next: wait(0.15, chain(['starship_dodge', 'starship_lightning']))
                      })
                  })
              })
          })
      )
  })}
</xml>`
};

export const demos = [simpleDemo, advancedDemo];
