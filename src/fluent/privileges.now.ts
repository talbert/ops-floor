import '@servicenow/sdk/global'
import { Acl, CrossScopePrivilege } from '@servicenow/sdk/core'

// What the server code of the game asks of the global scope. The platform wrote the first eight rows by itself on the first
// calls. They keep their ids. A package without them may be refused on a new instance, or for a player who is not an admin.
CrossScopePrivilege({
    $id: Now.ID['6570375e83dd1b50d6401665eeaad305'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'RESTAPIRequest',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['e570375e83dd1b50d6401665eeaad30b'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'RESTAPIRequestBody',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['e970375e83dd1b50d6401665eeaad38b'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'Glide API: string utilities',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['a970375e83dd1b50d6401665eeaad38f'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'GlideRecord.setValue',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['2970375e83dd1b50d6401665eeaad393'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'GlideRecord.insert',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['a970375e83dd1b50d6401665eeaad3be'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'GlideRecord.deleteMultiple',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['e570375e83dd1b50d6401665eeaad3c3'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultBuilder.setStatus',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['6570375e83dd1b50d6401665eeaad3c7'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultBuilder.setBody',
    targetScope: 'global',
    targetType: 'scriptable',
})

// The first saved shift of a plan marks the plan as played, so the server also updates a row.
CrossScopePrivilege({
    $id: Now.ID['a901ef9fdaf0ade2fd6b31a2b65d0ceb'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'GlideRecord.update',
    targetScope: 'global',
    targetType: 'scriptable',
})

// The two error pages of the Wallboard. The wide rule of the Wallboard lets only players in, and a rule for one route
// replaces it. So these two say: every signed-in user. They show fixed words and read no data.
// The daily shift and the celebration pictures. Without these rows the first player gets a line for each on the page.
CrossScopePrivilege({
    $id: Now.ID['05746ee683d59b50d6401665eeaad37a'],
    operation: 'read',
    status: 'allowed',
    targetName: 'sys_user',
    targetScope: 'global',
    targetType: 'sys_db_object',
})

CrossScopePrivilege({
    $id: Now.ID['55e32aa683d59b50d6401665eeaad3b8'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultBuilder.setHeader',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['59e32aa683d59b50d6401665eeaad38c'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultBuilder.setContentType',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['e1e32aa683d59b50d6401665eeaad3bc'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultBuilder.getStreamWriter',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['61e32aa683d59b50d6401665eeaad3c0'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'ScriptableServiceResultStreamWriter.writeString',
    targetScope: 'global',
    targetType: 'scriptable',
})

CrossScopePrivilege({
    $id: Now.ID['96556a6a83d59b50d6401665eeaad3d4'],
    operation: 'execute',
    status: 'allowed',
    targetName: 'GlideDigest.getMD5Hex',
    targetScope: 'global',
    targetType: 'scriptable',
})

Acl({
    $id: Now.ID['f30ea146db42b104218f0915f70bd6fe'],
    type: 'ux_route',
    operation: 'read',
    localOrExisting: 'Existing',
    name: 'x.906694.ops-floor-wallboard.no-access',
    securityAttribute: 'user_is_authenticated',
})

Acl({
    $id: Now.ID['1933cc8af6b905c0dcfb938c82baefdd'],
    type: 'ux_route',
    operation: 'read',
    localOrExisting: 'Existing',
    name: 'x.906694.ops-floor-wallboard.not-found',
    securityAttribute: 'user_is_authenticated',
})
