class OpsFloorProbeServer {
    // P8. Own code, with no module.
    plain(input) {
        return { ok: true, round: Number(input.round), data: { door: 'script include', run_id: String(gs.generateGUID()), took_ms: 0 } };
    }

    // P8. The same call through the module of src/server.
    answer(input) {
        const { answer } = require('x_906694_ofprobe/ops-floor-probes/0.0.1/src/server/probe-core.ts');
        return answer(input, 'script include with module');
    }

    // P7.
    save(input) {
        const { save } = require('x_906694_ofprobe/ops-floor-probes/0.0.1/src/server/probe-core.ts');
        return save(String(input.run_id), 'broker', Number(input.wait_ms));
    }

    count(input) {
        const { count } = require('x_906694_ofprobe/ops-floor-probes/0.0.1/src/server/probe-core.ts');
        return count(String(input.run_id));
    }
}
