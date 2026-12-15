declare module 'mssql/msnodesqlv8' {
  import * as sql from 'mssql';
  const mssql: typeof sql;
  export default mssql;
  export * from 'mssql';
}
