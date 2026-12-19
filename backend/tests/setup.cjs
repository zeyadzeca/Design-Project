// Tests run without SQL Server: the native Windows driver is replaced by an inert stub.
const Module = require('module');
const orig = Module._load;
Module._load = function (request, ...rest) {
  if (request === 'mssql/msnodesqlv8' || request === 'msnodesqlv8') {
    return { default: { connect: async () => { throw new Error('No database in unit tests'); }, Transaction: class {}, Request: class {} } };
  }
  return orig.call(this, request, ...rest);
};
