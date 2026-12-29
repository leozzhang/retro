import { readdirSync, readFileSync, statSync } from 'node:fs';
import { exportWorld } from './world/export';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PROFILES } from './data/fbs/profiles';
import { TEAM_HISTORY } from './data/fbs/history';

/**
 * The default world is fictional (docs/WORLD.md). These checks keep real schools, mascots, players, bowls,
 * awards, conferences and leagues from coming back into anything the game shows: team data, history, and
 * every string literal in the code the game runs. Real people's names are kept only as hashes.
 */

/** The real 2026 teams by id: school and mascot (the `real-world-2026` tag). */
const REAL_TEAMS = [
  'alabama|Alabama|Crimson Tide', 'arkansas|Arkansas|Razorbacks', 'auburn|Auburn|Tigers', 'florida|Florida|Gators',
  'georgia|Georgia|Bulldogs', 'kentucky|Kentucky|Wildcats', 'lsu|LSU|Tigers',
  'mississippistate|Mississippi State|Bulldogs', 'missouri|Missouri|Tigers', 'oklahoma|Oklahoma|Sooners',
  'olemiss|Ole Miss|Rebels', 'southcarolina|South Carolina|Gamecocks', 'tennessee|Tennessee|Volunteers',
  'texas|Texas|Longhorns', 'texasam|Texas A&M|Aggies', 'vanderbilt|Vanderbilt|Commodores',
  'illinois|Illinois|Fighting Illini', 'indiana|Indiana|Hoosiers', 'iowa|Iowa|Hawkeyes', 'maryland|Maryland|Terrapins',
  'michigan|Michigan|Wolverines', 'michiganstate|Michigan State|Spartans', 'minnesota|Minnesota|Golden Gophers',
  'nebraska|Nebraska|Cornhuskers', 'northwestern|Northwestern|Wildcats', 'ohiostate|Ohio State|Buckeyes',
  'oregon|Oregon|Ducks', 'pennstate|Penn State|Nittany Lions', 'purdue|Purdue|Boilermakers',
  'rutgers|Rutgers|Scarlet Knights', 'ucla|UCLA|Bruins', 'usc|USC|Trojans', 'washington|Washington|Huskies',
  'wisconsin|Wisconsin|Badgers', 'bostoncollege|Boston College|Eagles', 'california|California|Golden Bears',
  'clemson|Clemson|Tigers', 'duke|Duke|Blue Devils', 'floridastate|Florida State|Seminoles',
  'georgiatech|Georgia Tech|Yellow Jackets', 'louisville|Louisville|Cardinals', 'miami|Miami|Hurricanes',
  'ncstate|NC State|Wolfpack', 'northcarolina|North Carolina|Tar Heels', 'pittsburgh|Pittsburgh|Panthers',
  'smu|SMU|Mustangs', 'stanford|Stanford|Cardinal', 'syracuse|Syracuse|Orange', 'virginia|Virginia|Cavaliers',
  'virginiatech|Virginia Tech|Hokies', 'wakeforest|Wake Forest|Demon Deacons', 'arizona|Arizona|Wildcats',
  'arizonastate|Arizona State|Sun Devils', 'byu|BYU|Cougars', 'baylor|Baylor|Bears', 'cincinnati|Cincinnati|Bearcats',
  'colorado|Colorado|Buffaloes', 'houston|Houston|Cougars', 'iowastate|Iowa State|Cyclones', 'kansas|Kansas|Jayhawks',
  'kansasstate|Kansas State|Wildcats', 'oklahomastate|Oklahoma State|Cowboys', 'tcu|TCU|Horned Frogs',
  'texastech|Texas Tech|Red Raiders', 'ucf|UCF|Knights', 'utah|Utah|Utes', 'westvirginia|West Virginia|Mountaineers',
  'boisestate|Boise State|Broncos', 'coloradostate|Colorado State|Rams', 'fresnostate|Fresno State|Bulldogs',
  'oregonstate|Oregon State|Beavers', 'sandiegostate|San Diego State|Aztecs', 'texasstate|Texas State|Bobcats',
  'utahstate|Utah State|Aggies', 'washingtonstate|Washington State|Cougars', 'army|Army|Black Knights',
  'charlotte|Charlotte|49ers', 'eastcarolina|East Carolina|Pirates', 'fau|Florida Atlantic|Owls',
  'memphis|Memphis|Tigers', 'navy|Navy|Midshipmen', 'northtexas|North Texas|Mean Green', 'rice|Rice|Owls',
  'southflorida|South Florida|Bulls', 'temple|Temple|Owls', 'tulane|Tulane|Green Wave', 'tulsa|Tulsa|Golden Hurricane',
  'uab|UAB|Blazers', 'utsa|UTSA|Roadrunners', 'airforce|Air Force|Falcons', 'hawaii|Hawaii|Rainbow Warriors',
  'nevada|Nevada|Wolf Pack', 'newmexico|New Mexico|Lobos', 'northdakotastate|North Dakota State|Bison',
  'northernillinois|Northern Illinois|Huskies', 'sanjosestate|San Jose State|Spartans', 'unlv|UNLV|Rebels',
  'utep|UTEP|Miners', 'wyoming|Wyoming|Cowboys', 'appstate|App State|Mountaineers',
  'arkansasstate|Arkansas State|Red Wolves', 'coastalcarolina|Coastal Carolina|Chanticleers',
  'georgiasouthern|Georgia Southern|Eagles', 'georgiastate|Georgia State|Panthers', 'jamesmadison|James Madison|Dukes',
  'louisiana|Louisiana|Ragin\' Cajuns', 'louisianatech|Louisiana Tech|Bulldogs', 'marshall|Marshall|Thundering Herd',
  'olddominion|Old Dominion|Monarchs', 'southalabama|South Alabama|Jaguars',
  'southernmiss|Southern Miss|Golden Eagles', 'troy|Troy|Trojans', 'ulm|ULM|Warhawks', 'akron|Akron|Zips',
  'ballstate|Ball State|Cardinals', 'bowlinggreen|Bowling Green|Falcons', 'buffalo|Buffalo|Bulls',
  'centralmichigan|Central Michigan|Chippewas', 'easternmichigan|Eastern Michigan|Eagles',
  'kentstate|Kent State|Golden Flashes', 'miamioh|Miami (OH)|RedHawks', 'ohio|Ohio|Bobcats',
  'sacramentostate|Sacramento State|Hornets', 'toledo|Toledo|Rockets', 'umass|UMass|Minutemen',
  'westernmichigan|Western Michigan|Broncos', 'delaware|Delaware|Fightin\' Blue Hens', 'fiu|FIU|Panthers',
  'jacksonvillestate|Jacksonville State|Gamecocks', 'kennesawstate|Kennesaw State|Owls', 'liberty|Liberty|Flames',
  'middletennessee|Middle Tennessee|Blue Raiders', 'missouristate|Missouri State|Bears',
  'newmexicostate|New Mexico State|Aggies', 'samhouston|Sam Houston|Bearkats',
  'westernkentucky|Western Kentucky|Hilltoppers', 'notredame|Notre Dame|Fighting Irish', 'uconn|UConn|Huskies',
].map((r) => r.split('|'));

/** Hashes of the real players and trophy winners the original data named (cyrb53 of the letters, lower case). */
const REAL_PEOPLE = new Set((
  '109n41uantw 10oappkuxns 10or35mar26 10p7x5nunlb 10sa64xu8va 10u9y8evrln 10x5ah3kdb3 10y53e19qkm 118xy7drzam' +
  '11bq9l65e5p 11ktcxc4a8j 11pyw60i5sp 11wi18y39wi 11zmkkfqysw 12201dwrhx7 124ehzdpnb2 126f4ayhzs8 126wc6bukx1' +
  '12c5cbnzw12 12eu9e588oe 12f5o5k877n 12qcluc9k2h 12tlxkt4nhc 12xywj9y9j7 12y68kvxsvu 12z2lwevsbu 1309d4j8n5q' +
  '13ep53slhbd 13mxufaepa1 13zr03d96ej 1405vl3pnyx 143hxj5krh0 1475x953ncm 14ay0swy8du 14eje3pxyxn 14n3gmqjvjd' +
  '14tcyyrmd2z 14thflzqmq5 14u5va2x193 14uzv6m6wmq 14wreprd9q4 15315wpelze 155sixcf7hy 15ctenp15fx 15flgx038qr' +
  '15g9tm0f00p 15j23d98m8i 15jp5zpx2gw 15pgy0cz0ui 15qsxxgxjhm 15uepsabmdt 15v773fv8ov 163cq6kfhz1 163ybl79sj5' +
  '166suwtjacm 16q14nue8ws 16to7gzbns2 16woruerdpl 171g4crzcim 17ap818vyfu 17kopcyzfiz 17ph54sdr5i 17ui0wo226j' +
  '180oc7ehun5 18461g5sef9 189wgp4ck2t 18ab063zm8f 18r99t78ptl 18vyzatnq9n 197oegrntbl 19fsx84xed8 19o39mx0zxb' +
  '19r6byo4onk 19s5w6cioc 19vxdee5p5d 19yflq6h3fo 1a8mtk8jebe 1afo5aw9q35 1alc71ujd07 1aohmephyxe 1atldiozw7k' +
  '1avhkkz8nz5 1azg9ouavp8 1b0qq3ubirz 1b2rphui7w0 1bi62fcwbze 1bosl5lmujw 1bshs8w1m4y 1btazlhqwji 1bxdgm68nf0' +
  '1c920t05kgg 1cgmeeq49up 1ch1gro4lzy 1cjh4a7afp1 1ckdbaj869u 1cqdb17j17z 1crcyd6zkqm 1cwhnr3qjtb 1d27daufysg' +
  '1d2lujzmmrg 1d3hkkmjl5b 1deyepbbhiw 1df2lfd1yhz 1dhd885ar5i 1din8umq2np 1do4mdj7w0n 1do7fchke3e 1e1cbb0y36g' +
  '1e30axl8gnh 1e9b3lcccg9 1eaj4xfk7ie 1ecfc98sffj 1egt6ek6efm 1eh6dezf810 1ejgn89qovq 1ejvgbjcmy 1emyrdzxmar' +
  '1eo8fiww3ir 1ep7nffepfa 1eskxbdllje 1esxgx15sqc 1et2nb2d47l 1etq7ow2cql 1f05dvp089d 1f4ep8ufpxs 1f7n1asg9v5' +
  '1f9zlt41j2l 1fa123tk50o 1fblbpka70x 1fd65l83ccq 1fhks7xlpnf 1fk4qhynryt 1fpj32i2zqy 1fwc8wk5voe 1g5nmwmk42g' +
  '1gd04g9p32z 1goal79qbtb 1gt8tt6mgy7 1h07zkzhkhw 1h0grtyfp6s 1h0wf3pl9lg 1h9ctn3d45o 1hb8h7qm4kh 1hip922lpot' +
  '1hluwe5ttu6 1hoybt4qrzd 1hr01xcsljc 1hs7tqbvsb8 1hx8v9qtfyv 1ic62ou9njj 1inkybsysrl 1ip3vyhndwk 1isjkctt48f' +
  '1ixw6m9174e 1j9ohcjyhto 1jddogtkw83 1je6agzncig 1jer2sn78e9 1jg2gat01k 1jlse34b0ih 1k59m7j3elh 1kfc755ukxk' +
  '1kgq84hl2v5 1kkveign156 1l5olbw66zu 1l9cw5yxbs 1lh68dajpvv 1llexirc3q2 1lmw2nwl288 1lqdkhblvfi 1lypoed4k7o' +
  '1m4pjalrcbp 1mor3pcn54f 1mpnnplg5u4 1mqtrj93s3l 1my4rz7986w 1mzmbk1y5o6 1n32lo5jpbe 1n3dlzy661f 1ncy4hfnada' +
  '1njr2pt2u76 1nksya0ilbz 1npb4wn6ty3 1o1p01nyyc6 1o3m1q1zm4g 1o5yxu0k0l4 1o5z55rhgdr 1obzmsiornu 1of66f5lx6f' +
  '1oky6tjitsd 1p20rbkrld6 1p4pir26sf4 1p8gknlpgri 1pdx1ku4xcw 1pg39dhw9yz 1pra9jgyqq 1q4j479rjay 1q4jzc5x1sl' +
  '1q7umb4b8pe 1q9rcpnbttq 1qay3pnv310 1qdptxtzua2 1qm8h7c17u1 1qny3cpkgvj 1qvtm986b1l 1qyqxw2zc42 1r104ls31hu' +
  '1r556npmilb 1r7foggg0k9 1r9se2eeces 1raywahk6o9 1rdvwr0mqrd 1regiw1o2vv 1remse08yvh 1rhv03fedq 1rq2w7rzfx' +
  '1rrqntmxgqa 1ruiejjiht1 1rv0jj4d4re 1rz7e9vgb60 1s2onds96zv 1s2y26a8wds 1sjhqsd3vpq 1sp51fi6duy 1srkszyxs65' +
  '1st1k29cgfz 1sybkgo2x9o 1sz1njo3bbf 1t283tas788 1t543c9m23e 1t5i351vtzm 1t78oakp92y 1t97zl89pfm 1te5u3i6tvm' +
  '1tg4onkdfhu 1tlw802ttbl 1tqmhqehmk7 1txedt4xh8h 1u3kmgnjjwv 1ubo96sz1h3 1ufam4dyzi6 1ujn7ba4m3w 1uldzhhdu9f' +
  '1uuw38r10m3 1v7pzr37i3y 1v8whtje2c 1vefpepp60s 1vj223njd8h 1vkwi3j0ewx 1vl6ecnwz3v 1vuyz7el2zq 1w5y6ekuvky' +
  '1wbgohf4lum 1wfqe55sxj 1wmf4n0ej4g 1wpias06rqn 1ws52rdav0v 1wwiahepruj 1x8rb4bo4i6 1xd3xk4h04l 1xdy9yzlnd5' +
  '1xg5bmsq03 1xgn7wxn2fe 1xpdu0hkux3 1xvb0fnd44x 1xyjo6hnevd 1y0w9gac0xr 1y5gq0gjo4f 1y7vlxhnxis 1ya7dgz4o6' +
  '1yd1g1ymsio 1yl702afek0 1ynelqxa58p 1ypg5ilxevd 1yrvqnbwhco 1z55o1nq1lt 1zbi7q6qn4n 1zeb9u591w4 1zq8bxrdll8' +
  '200da3xkay8 206l77aeiqk 20e88ryy70l 20n5elxbyi9 20q90g5kv5y 20qgtysvwli 20sn0022szd 20t0cmo8fk0 20w8rbv68xk' +
  '2118bv310gp 213exwtejh3 215i6l567xg 218nyeyzeiz 21a1vr9z6e0 21l9gt7372z 21w86k19zdp 22b82ys88vg 22bzufbwb1y' +
  '22dii4u0wsf 22j9h8jkt21 22p73buh3sh 22qrge7w3co 22v2yogxn5o 22xm5f868nb 230krjwbgnx 234irlafqtj 237urhzdmb1' +
  '23gn1szgxbr 23kse3cazr2 23vququl1r2 23x340pyah8 240mlvbmrwp 248liw5cg7b 24ecyo1qg3l 24q3zxk11kw 24qe0y7qef9' +
  '24sb0qduio2 24tyi64lnvz 24vxec6bvwh 254lhmhfqmh 25cxs7y7gw3 25czwlmlvf0 25hi8yw35bq 25nef1vnp4q 25o2k25yge3' +
  '25u6vnq9clj 2642ayrhntw 264ixtm3o25 26992i30182 26ag3ivf0r3 26cypeuctgb 26fyar2rnky 26kpz0683zv 26xx5r1j3by' +
  '26yrl5zkt2p 27bwon55oep 27p5t3yxstx 27tli5l7oze 27xpwg3tczg 27ziw8mmn6t 280s2209s0c 2823q6qcyld 286zkb3kvst' +
  '28ceam6j70q 28cj25i3dtj 28waqchkxxh 298e56nygrt 298zf2msl18 29crfmmnetv 2a3zm6b089i 2a6e0k0af0b 2a8syawq8jo' +
  '2abvqndrnnj 2amyzoomh5q 2an7mrkaiz8 2azadork4g1 2b6p9trnt8c 2b70b66ii1l 2b7eqlqebm3 2b8o4f7tpzv 2bhzu8881fo' +
  '2btrj3ez8en 2c1hal7md70 2che6ws76yi 2dao7xcczih 2dkp1cdm1rp 2dqnajl4uh0 2dv2fechohw 2dxb7uxgesr 2e2zom4t20z' +
  '2e966irdw7q 2ehjzqwhiox 2eij9ozn4zp 2ej2zvcwhk7 2emfixolaoc 2eov9gwyh4i 2ezqlzwqjdj 2ezyhihh3id 2f05sxdt54v' +
  '2f0eknug5l2 2f7u49vn5ve 2f8isrosvsq 2fat83twmnf 2fdpq0nwst3 2fn92qm643d 2fxhwa3817z 2fybm00kvd0 2fzy3p82ps0' +
  '2g5xltwz7bf 2gewpfcjom1 2gi95gucbdt 2gma4d9tnev 2jqivhovd3 2vdyohik8r 2wbchv037e 2xd3ogqyz7 2yy46hd66r 32ny96x6t8' +
  '35brg9tu56 39ou7wnhmn 3bze9nbdw2 3dc1aoo6v 3j8pxdnujl 3lpv0zx5ph 3pz3qzxob2 3u3gdhyrov 3wzcrfa6fs 3xpzkx0v6r' +
  '3y5zbi8s3i 40x6lizl1h 456qi9qing 4a1oidf4kd 4hyvng9t46 4lcln8nsjr 4mlngbe7t9 4r5obb5vlf 4sykp8ugnf 4zda6pjxwh' +
  '536i56295a 58qkyg7cpd 5f8b9famxm 5ffon1e2t8 5jmdx07ccg 5k91xjy91n 5nqt7aim6t 5u1iw9f2wy 5vbq9hz7fk 60wo0wo07o' +
  '6b157vvbnz 6nfva1dkii 6nwca7d2lo 6qjbkp7x1u 6x6q763ff3 6yefmkc0f0 76ehpra420 7c7b8sdmaj 7cpykxykpc 7gsh6b3jcx' +
  '7ijp9zujcy 7m1otuga2n 7m7ry86mo5 7yhhkou8g8 808r0prjip 8ilenrvgvb 8oee1x5024 8q94fjwot4 8tevojn705 8uzv2eaaee' +
  '93ethys05b 94jw6j1p3o 95lda62vge 9ehitbm4l7 9i47brpez1 9j5p8ra3po 9jf9ip1bte 9jhld0j9xs 9kltj01sx7 9kyvue473k' +
  '9u9cti72ey a7pl47rush ahi6qd5liu amwm02l0ku anpn1n7imx ap0sckarv6 ar12zpilk4 asa62mp2k8 b2exqnvi0m b7qslv9qyc' +
  'blw29n8wpc bnkuj42ulu brdrv23s2k bzqodpz71k bzz5e50ttp c0rult4jpt c4vcld5enc c81twm94wp c8zdl2mp59 c9i6xezmnw' +
  'cax8qjqxnc cbpqn6tl7s coihvnyo69 cyojj29pmd d8bvnlbc1q d8gxev27dt d9kmlk2tx4 dgk4d3wfef dle3kjsqdu dtsnw6uga7' +
  'dxs55vlir3 dykjz83voq dz5fs3jkpy e3wmz6vbru e8ejli673 eh02piba6h erix1shmtb f4xgphpirw f6xp57en0z fc1t56cu5q' +
  'ffw8lrc1gh fg9lhr86z8 fhqlfjqbcb g66xpyq9ps g7natvt4b g7soeo97zn gi09wd77ee gvgtoxrbn6 gvu3cfjelx hdlxbh8wdu' +
  'hew06sm742 hp3vczmtdo hp6u0n196v hw07fwwwlu i16frzdycc i1tvts54x i3b6db159v i6ns16xgr i82vtbpcxu idux7dfjxp' +
  'iifcy21ncp ipgh8itvud isfhowi70j iuoslzi7c8 ixfpckr9wd j32a6qxshb j5v2hqausr j6wtzy1b4j j764h19pca jdbrtiacu0' +
  'jfbz0ynx3p jpvz8l1xfb k1kw40fcy2 k1uobo1e5k k2tt5hnt71 k73o8xppgz k8l5np706f kdprzqlgpx kesjt2fssg kl7ky4joak' +
  'l1pkz8lqte l2sh6wi8o5 lalzdihmny le6m5w337x lglrpsc2r2 lmft3w4m9a lmlqolbayx loh6g5aq0y lzbmpv3knk lzz1oftfhs' +
  'md8m1zgvdh mexddpt8sd mfy4g58hal mkvd92bfjj mnly7w1tjf mqn1mxqv50 munqlvexne n4pm7vsuas n7tsjxsmof n8jtt2hqvb' +
  'nda8q5tbx7 nhn0q3aur0 nlwg3fvk6x nlym8g4ya6 nn88u1ijtb noao9e1bbg nojln6lqf5 ntvzpd64zc nwpeild34g o4ktevyrqa' +
  'o54smwfxuz o5jnleqihb o6f5bxixv2 o9kuzfivp7 oeshesx9pm oi2wghnsyy oklr8mqdel onjtlmtkul oxbpjognme oysvu13n63' +
  'p17njib2w6 p34axnp0xc p3zrt4n6o0 p4ij8guqco pb70cv6eit pbxxsky3qa pqw4ztvl8c prrx986f4d pylw4z7peh q4qbpvn6zl' +
  'q7tyrydnwm qermhex7mc qfsijb57im qglbyonjb7 qk81hv9vpz qktv3em865 rczbbjzwmr rm73lacom5 rn0mnb1ho4 rpnzldgkfh' +
  'rvounijcqc s8eox7lsb scw7aoxn6l sl4ri9x5q2 sliwqab166 sn7e84d9ij strqsm6i99 stur1a0rrj t548pv7uf0 t5am1k0p42' +
  't7vxjfxy2m tfezml6v1x tih2eaoag5 tjf71co35n trb4r2r6bv trn0efb2zy tscyak5kyv tvk7qhft1j tvwr8m5etl twnli1vfn9' +
  'txwr2jvrfr u2ysc0d9bc u7iz5hhnt6 u9bme1wh5l uhbbrh8xdm uo9dx68kin ux7ita09a3 v05fvqqj1b v2wkbcgnmf v60bnwjnd5' +
  'v60vwsmjxp v6a0832iz3 vse0r4opy0 vse6zao3qw vvju96lsmr vzqmdp1u2b w3ckv282mx w9o2vksxct wcxk41oxvh wcy9fzk6g9' +
  'wdtlav2cjk wvia5pwalk wvnxpe9y79 wvsm6e0bl9 ww36iw9zkl wwoyrrdahp wyl9chn3e3 wzg0dhbrux x37nhm7hi6 x86lc64da5' +
  'x8kzd2mq4q xcnrq18po2 xdixgay6kb xfn8hh3ig4 xv9pabeqft xyvb7sy9b ydnhown296 yefpr54xvy yiqxfu0itc yk4u76aj9q' +
  'ymtuzklz8w yt1zo496az yy4ch3jnqh z2l2tbp7z2 zds30qzwq8 ze52ad1gt2 zjif8rnk82 zmrzqdzb0l zycwbj5sxr'
).split(' '));

function cyrb53(str: string): number {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}
const personHash = (name: string) => cyrb53(name.toLowerCase().replace(/[^a-z]/g, '')).toString(36);

/** Marks that must not appear in a shown string: whole words, as written or in capitals. */
const TERMS: (string | RegExp)[] = [
  // Awards and their namesakes.
  'Heisman', 'Biletnikoff', 'Doak Walker', "O'Brien Award", 'Lou Groza', 'Outland', 'Thorpe Award', 'Nagurski', 'Lombardi',
  'Butkus', 'Bednarik', 'Maxwell Award', 'Walter Camp', 'Unitas', 'Ray Guy',
  // Bowls, the big ones included.
  'Rose Bowl', 'Sugar Bowl', 'Orange Bowl', 'Cotton Bowl', 'Fiesta Bowl', 'Peach Bowl', 'Citrus Bowl', 'Alamo Bowl', 'Gator Bowl',
  'Pop-Tarts', 'Holiday Bowl', 'ReliaQuest', 'Music City Bowl', 'Texas Bowl', 'Las Vegas Bowl', 'Liberty Bowl', 'Pinstripe',
  'Sun Bowl', 'Military Bowl', 'Armed Forces Bowl', 'Birmingham Bowl', 'First Responder', 'LA Bowl', 'Hawaii Bowl',
  'Arizona Bowl', 'Camellia', 'New Orleans Bowl', 'Boca Raton Bowl', 'Cure Bowl', 'Frisco Bowl', 'Myrtle Beach Bowl',
  'Potato Bowl', 'Bahamas Bowl', 'GameAbove', 'New Mexico Bowl', 'Independence Bowl', 'Fenway Bowl', 'Mayo Bowl', 'Outback Bowl',
  'Quick Lane', '68 Ventures', 'Xbox',
  // Rivalries.
  'Iron Bowl', 'Egg Bowl', 'Apple Cup', 'Oaken Bucket', 'Paul Bunyan', 'Jeweled Shillelagh', 'Platypus', 'Backyard Brawl',
  'Holy War', 'Red River', 'Cocktail Party', 'Territorial Cup', 'Old-Fashioned Hate', 'Commonwealth Cup', 'Victory Bell',
  // Conferences and leagues.
  /\bSEC\b/, 'Big Ten', /\bACC\b/, 'Big 12', 'Pac-12', 'Mountain West', 'Sun Belt', 'Conference USA', /\bC-USA\b/, 'American Athletic',
  'Mid-American', /\bCFP\b/, 'College Football Playoff', /\bAP (?:Top|TOP|poll|Poll|POLL|PRESEASON)/, /\bNFL\b/, /\bNCAA\b/, /\bFBS\b/,
  /\bFCS\b/, /\bESPN\b/, 'Saturday Gridiron',
  // Schools whose names are their own marks.
  'Ohio State', 'Penn State', 'Notre Dame', 'Ole Miss', /\bLSU\b/, /\bUSC\b/, /\bUCLA\b/, /\bBYU\b/, /\bTCU\b/, /\bSMU\b/, /\bUCF\b/,
  /\bUNLV\b/, /\bUTEP\b/, /\bUTSA\b/, /\bUAB\b/, /\bFIU\b/, /\bFAU\b/, 'UConn', 'UMass', 'Clemson', 'Vanderbilt', 'Texas A&M',
  'Virginia Tech', 'Georgia Tech', 'Texas Tech', 'Boise State', 'Wake Forest', 'Boston College', 'Stanford', 'Northwestern',
  'Purdue', 'Rutgers', 'Baylor', 'Tulane', 'Rice Owls',
];

/** Every real mascot, and every real school with its mascot. */
for (const [, school, mascot] of REAL_TEAMS) TERMS.push(`${school} ${mascot}`, mascot);

/** Mascots that are plain words too (a generic animal, a role): checked on team data, not in every string. */
const COMMON = new Set([
  'Tigers', 'Bulldogs', 'Wildcats', 'Eagles', 'Owls', 'Bears', 'Cougars', 'Huskies', 'Panthers', 'Cardinals', 'Falcons', 'Bulls',
  'Rebels', 'Broncos', 'Bobcats', 'Spartans', 'Trojans', 'Aggies', 'Cowboys', 'Rams', 'Knights', 'Pirates', 'Rockets', 'Dukes',
  'Flames', 'Hornets', 'Miners', 'Bison', 'Ducks', 'Beavers', 'Gators', 'Badgers', 'Bruins', 'Orange', 'Cardinal', 'Hurricanes',
  'Mustangs', 'Jaguars', 'Monarchs', 'Golden Eagles', 'Mountaineers', 'Cyclones', 'Volunteers', 'Commodores', 'Lobos', 'Blazers',
  'Wolf Pack', 'Zips', 'Midshipmen', 'Minutemen', 'Utes', 'Terrapins', 'Sooners', 'Gamecocks', '49ers', 'Rainbow Warriors',
]);

/** Literals allowed to hold a term: file and the literal's text. Hometown cities, state names, surnames. */
const ALLOW: [RegExp, RegExp][] = [
  [/render[\\/]officeArt\.ts$/, /^'MAC'$/],
  // The recruit's NFL want is a save key; it shows as THE PRO PATH.
  [/(data[\\/]recruits|season[\\/]recruiting|season[\\/]types)\.ts$/, /^'NFL'$/],
  // The award's tuning constant inside a template.
  [/season[\\/]calls\.ts$/, /HEISMAN\.exAward/],
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) return sourceFiles(p);
    return /\.ts$/.test(f) && !/\.test\.ts$/.test(f) ? [p] : [];
  });
}

/** String literals outside comments, roughly: enough for UI text. */
function literals(src: string): string[] {
  const out: string[] = [];
  for (const raw of src.split('\n')) {
    const t = raw.trim();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) continue;
    out.push(...(raw.match(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g) ?? []));
  }
  return out;
}

/** A term as a whole word, as written (shown text uses it as written or in capitals; lower case is a code key). */
const word = (t: string) => new RegExp(`(^|[^A-Za-z])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^A-Za-z])`);

function hits(text: string, terms: (string | RegExp)[]): string[] {
  return terms.filter((t) =>
    typeof t === 'string' ? [t, t.toUpperCase()].some((v) => word(v).test(text)) : t.test(text),
  ).map(String);
}

const SHOWN = TERMS.filter((t) => typeof t !== 'string' || !COMMON.has(t));

describe('the fictional world', () => {
  it('no team keeps its real school, mascot or name', () => {
    const real = new Map(REAL_TEAMS.map(([id, school, mascot]) => [id, { school, mascot }]));
    const full = new Set(REAL_TEAMS.map(([, s, m]) => `${s} ${m}`.toLowerCase()));
    const bad: string[] = [];
    for (const p of PROFILES) {
      const r = real.get(p.id)!;
      if (p.school === r.school || p.mascot === r.mascot || full.has(`${p.school} ${p.mascot}`.toLowerCase())) bad.push(p.id);
    }
    expect(bad).toEqual([]);
    expect(new Set(PROFILES.map((p) => `${p.school} ${p.mascot}`)).size).toBe(PROFILES.length);
    expect(new Set(PROFILES.map((p) => p.abbr)).size).toBe(PROFILES.length);
  });

  it('no real player or trophy winner by name', () => {
    const names = [
      ...PROFILES.flatMap((p) => p.standouts.map((s) => s.name)),
      ...Object.values(TEAM_HISTORY).flatMap((h) => h.heisman.map((x) => x.name)),
    ];
    expect(names.filter((n) => REAL_PEOPLE.has(personHash(n)))).toEqual([]);
  });

  it('no mark in a shown string', () => {
    const files = [...['data', 'season', 'render', 'game', 'engine', 'sim', 'world'].flatMap((d) => sourceFiles(join('src', d))), 'src/main.ts'];
    const bad: string[] = [];
    for (const f of files) {
      for (const lit of literals(readFileSync(f, 'utf8'))) {
        if (ALLOW.some(([file, text]) => file.test(f) && text.test(lit))) continue;
        for (const h of hits(lit, SHOWN)) bad.push(`${f}: ${h} in ${lit.slice(0, 80)}`);
      }
    }
    for (const f of ['index.html', 'public/title/reel.json']) for (const h of hits(readFileSync(f, 'utf8'), SHOWN)) bad.push(`${f}: ${h}`);
    expect(bad).toEqual([]);
  });

  it('no mark in the default world as a world file (the template players start from)', () => {
    const file = JSON.stringify(exportWorld());
    expect(hits(file, SHOWN)).toEqual([]);
    const names = Object.values(exportWorld().teams!).flatMap((t) => (t.standouts ?? []).map((s) => s.name));
    expect(names.filter((n) => REAL_PEOPLE.has(personHash(n)))).toEqual([]);
  });
});
