function transform(input) {
    // P16. Runs in the composite broker, after the GraphQL query.
    var data = (input.answer && input.answer.data) || {};
    var table = (data.GlideRecord_Query || {}).x_906694_ofprobe_item || {};
    var rows = table._results || [];
    return { count: rows.length, line: rows.map(function (row) { return row.title && row.title.value; }).join(', ') };
}
