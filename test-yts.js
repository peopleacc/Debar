const yts = require('youtube-search-api');

async function run() {
    try {
        const res = await yts.GetListByKeyword("you belong with me", false, 8, [{type: 'video'}]);
        console.log(JSON.stringify(res.items[0], null, 2));
    } catch(e) {
        console.error(e);
    }
}
run();
