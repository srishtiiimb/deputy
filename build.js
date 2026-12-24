/* Joins the files in src/ into one page, index.html, with nothing to install or download.   node build.js */
const fs = require('fs'), at = f => __dirname + '/' + f, read = f => fs.readFileSync(at(f), 'utf8'), b64 = f => fs.readFileSync(at('src/fonts/' + f)).toString('base64');
const face = (name, w, file, range) => `@font-face{font-family:${name};font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${b64(file)}) format('woff2')${range ? ';unicode-range:' + range : ''}}`;
const fonts = [face("'Baloo 2'", 700, 'baloo-700.woff2'), face("'Baloo 2'", 700, 'baloo-700-rupee.woff2', 'U+20B9'), ...[400, 500, 600].flatMap(w => [face('Hind', w, `hind-${w}.woff2`), face('Hind', w, `hind-${w}-rupee.woff2`, 'U+20B9')])].join('\n');
const js = ['core', 'shop', 'art', 'app'].map(f => read(`src/${f}.js`)).join('\n').replace(/<\/script/gi, '<\\/script');
const page = read('src/page.html').replace('/*fonts*/', () => fonts).replace('/*css*/', () => read('src/style.css')).replace('/*js*/', () => js);
fs.writeFileSync(at('index.html'), page.replace('<!--search-->\n', '')); console.log('index.html', Math.round(page.length / 1024) + ' KB');
if (process.argv[2]) fs.writeFileSync(process.argv[2], page.replace('<!--search-->', fs.readFileSync(process.argv[3], 'utf8').trim()));
