function onClick() {
    // A seed is a number from 1 to 2147483646. The same rule stands in the table.
    g_form.setValue('seed', String(1 + Math.floor(Math.random() * 2147483646)));
}
