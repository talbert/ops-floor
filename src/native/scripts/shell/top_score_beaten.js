// Tells a player, on the bell, that someone else now has the top score. Nobody else is told, and no email goes out.
(function executeRule(current) {
    // The best score before this one, of the same mode, pace and season. With equal scores, the first one holds the top.
    var top = new GlideRecord('x_906694_opsfloor_score');
    top.addQuery('mode', current.getValue('mode'));
    top.addQuery('pace', current.getValue('pace'));
    top.addQuery('engine_version', current.getValue('engine_version'));
    top.addQuery('sys_id', '!=', current.getUniqueValue());
    top.addQuery('sys_created_on', '<=', current.getValue('sys_created_on'));
    top.orderByDesc('score');
    top.orderBy('sys_created_on');
    top.setLimit(1);
    top.query();
    if (!top.next()) return;

    var holder = top.getValue('player');
    if (!holder || holder === current.getValue('player')) return;
    if (parseInt(current.getValue('score'), 10) <= parseInt(top.getValue('score'), 10)) return;
    gs.eventQueue('x_906694_opsfloor.score_beaten', current, holder, top.getUniqueValue());
})(current);
