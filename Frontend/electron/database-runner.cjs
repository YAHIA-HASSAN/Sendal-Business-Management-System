const { pathToFileURL } = require('node:url');
const [databaseTool, ...databaseArguments] = process.argv.slice(2);
process.argv.splice(2, process.argv.length - 2, ...databaseArguments);
process.env.SENDAL_DESKTOP_DATABASE_TOOL = '1';
import(pathToFileURL(databaseTool).href).catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.stack : 'Database helper failed.'}\n`, () => process.exit(1));
});
