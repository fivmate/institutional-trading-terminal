/**
 * Institutional Trading Terminal // The market list
 * Every market here had fresh prices and candles when it was measured on 22 December 2026. New crypto pairs are added by themselves (markets.js).
 * One line: code | name | what it is | group | hours | digits | normal spread in millionths | partner (- runs the other way) | other names
 */
window.MARKET_DATA = {
  made: '2026-12-22',
  biquote: `US30|Dow Jones|30 big US companies|index|index|2|60|SPY|us30 dow wall street ym djia
DXY|Dollar index|The US dollar against six currencies|index|fx|3|97|EUR/USD-|usdx usd index dx
XAGUSD|Silver|One ounce in US dollars|metal|metal|3|336|XAU/USD|xag si
USOIL|US crude oil|WTI, one barrel in US dollars|metal|metal|3|140|UKOIL|wti cl usoil crude petrol
USDJPY|USD/JPY|US dollar, Japanese yen|fx|fx|3|60|DXY|
AUDUSD|AUD/USD|Australian dollar, US dollar|fx|fx|5|106|NZD/USD|
USDCAD|USD/CAD|US dollar, Canadian dollar|fx|fx|5|88|DXY|
USDCHF|USD/CHF|US dollar, Swiss franc|fx|fx|5|120|DXY|
GBPJPY|GBP/JPY|British pound, Japanese yen|fx|fx|3|78|EUR/JPY|
EURJPY|EUR/JPY|Euro, Japanese yen|fx|fx|3|73|GBP/JPY|
NZDUSD|NZD/USD|New Zealand dollar, US dollar|fx|fx|5|214|AUD/USD|
EURGBP|EUR/GBP|Euro, British pound|fx|fx|5|124||
DE30|Germany DAX|The biggest German companies|index|metal|2|60|FR40|ger40 de40 ger30 german
UK100|UK FTSE 100|The 100 biggest British companies|index|metal|2|74|DE30|footsie britain london
JP225|Japan Nikkei 225|225 big Japanese companies|index|metal|2|60||jpn225 tokyo
UKOIL|Brent oil|One barrel in US dollars|metal|metal|3|154|USOIL|ukoil brn crude petrol
XNGUSD|Natural gas|In US dollars|metal|metal|4|2433||natgas ng gas
HK50|Hong Kong Hang Seng|50 big Hong Kong companies|index|metal|2|259||hsi china
FR40|France CAC 40|The 40 biggest French companies|index|metal|2|96|DE30|fra40 paris
STOXX50|Euro Stoxx 50|50 big companies of the euro area|index|metal|2|182|DE30|eu50 europe eurostoxx
AUS200|Australia ASX 200|The 200 biggest Australian companies|index|metal|2|127||au200 spi sydney
XCUUSD|Copper|In US dollars|metal|metal|2|405||hg xcu
XPTUSD|Platinum|One ounce in US dollars|metal|metal|2|2454|XAU/USD|xpt
XPDUSD|Palladium|One ounce in US dollars|metal|metal|3|5321||xpd
NVDA|Nvidia|NVDA, share|share|stock|2|3865||nvda
TSLA|Tesla|TSLA, share|share|stock|2|1244||tsla
AAPL|Apple|AAPL, share|share|stock|2|1168||aapl
AMZN|Amazon|AMZN, share|share|stock|2|1449||amzn
MSFT|Microsoft|MSFT, share|share|stock|2|1048||msft
META|Meta (Facebook)|META, share|share|stock|2|2214||meta
GOOGL|Alphabet (Google)|GOOGL, share|share|stock|2|1117||googl
AMD|AMD|AMD, share|share|stock|2|3023||amd
NFLX|Netflix|NFLX, share|share|stock|2|7591||nflx
JPM|JPMorgan Chase|JPM, share|share|stock|2|828||jpm
COST|Costco|COST, share|share|stock|2|6175||cost
BA|Boeing|BA, share|share|stock|2|8587||ba
MMM|3M|MMM, share|share|stock|2|807||mmm
ABT|Abbott|ABT, share|share|stock|2|763||abt
ABBV|AbbVie|ABBV, share|share|stock|2|723||abbv
ACNUSDT|Accenture token|ACN, a token that follows the share, day and night|share|crypto|2|1975||acn
ADBE|Adobe|ADBE, share|share|stock|2|567||adbe
ADP|ADP|ADP, share|share|stock|2|632||adp
AKAMUSDT|Akamai token|AKAM, a token that follows the share, day and night|share|crypto|2|1000||akam
BABA|Alibaba|BABA, share|share|stock|2|9241||baba
MO|Altria|MO, share|share|stock|2|1066||mo
XALUSD|Aluminium|In US dollars|metal|metal|2|1077||aluminum
AMDLUSDT|AMD 2x ETF token|AMDL, a token that follows the share, day and night|share|crypto|2|1000||amdl
AMT|American Tower|AMT, share|share|stock|2|639||amt
AMGN|Amgen|AMGN, share|share|stock|2|635||amgn
APLDUSDT|Applied Digital token|APLD, a token that follows the share, day and night|share|crypto|2|3129||apld
ANETUSDT|Arista Networks token|ANET, a token that follows the share, day and night|share|crypto|2|1183||anet
T|AT&T|T, share|share|stock|2|3419||t
TEAMUSDT|Atlassian token|TEAM, a token that follows the share, day and night|share|crypto|2|1000||team
AUDCAD|AUD/CAD|Australian dollar, Canadian dollar|fx|fx|5|148||
AUDCHF|AUD/CHF|Australian dollar, Swiss franc|fx|fx|5|123||
AUDCZK|AUD/CZK|Australian dollar, Czech koruna|fx|fx|5|1031||
AUDDKK|AUD/DKK|Australian dollar, Danish krone|fx|fx|5|1820||
AUDHUF|AUD/HUF|Australian dollar, Hungarian forint|fx|fx|3|792||
AUDJPY|AUD/JPY|Australian dollar, Japanese yen|fx|fx|3|88||
AUDMXN|AUD/MXN|Australian dollar, Mexican peso|fx|fx|5|428||
AUDNOK|AUD/NOK|Australian dollar, Norwegian krone|fx|fx|5|817||
AUDNZD|AUD/NZD|Australian dollar, New Zealand dollar|fx|fx|5|124||
AUDPLN|AUD/PLN|Australian dollar, Polish zloty|fx|fx|5|6170||
AUDSEK|AUD/SEK|Australian dollar, Swedish krona|fx|fx|5|2333||
AUDSGD|AUD/SGD|Australian dollar, Singapore dollar|fx|fx|5|462||
AUDTRY|AUD/TRY|Australian dollar, Turkish lira|fx|fx|3|3161||
AUDZAR|AUD/ZAR|Australian dollar, South African rand|fx|fx|5|288||
BIDU|Baidu|BIDU, share|share|stock|2|14327||bidu
BAC|Bank of America|BAC, share|share|stock|2|5358||bac
BBXUSDT|BBX token|BBX, a token that follows the share, day and night|share|crypto|2|1000||bbx
BILI|Bilibili|BILI, share|share|stock|2|3525||bili
BIIB|Biogen|BIIB, share|share|stock|2|810||biib
BTCAUD|Bitcoin / AUD|Bitcoin in Australian dollars|crypto|crypto|2|1000||
BTCCNH|Bitcoin / CNH|Bitcoin in Chinese yuan, offshore|crypto|crypto|2|1000||
BTCXAU|Bitcoin / gold|Bitcoin in ounces of gold|crypto|crypto|3|1000||
BTCXAG|Bitcoin / silver|Bitcoin in ounces of silver|crypto|crypto|2|1000||
BTCZAR|Bitcoin / ZAR|Bitcoin in South African rand|crypto|crypto|2|1000||
BB|BlackBerry|BB, share|share|stock|2|10337||bb
BXUSDT|Blackstone token|BX, a token that follows the share, day and night|share|crypto|2|1000||bx
BWETUSDT|Breakwave Tanker ETF token|BWET, a token that follows the share, day and night|share|crypto|2|1000||bwet
BMY|Bristol-Myers Squibb|BMY, share|share|stock|2|1037||bmy
AVGO|Broadcom|AVGO, share|share|stock|2|2728||avgo
CADCHF|CAD/CHF|Canadian dollar, Swiss franc|fx|fx|5|115||
CADCZK|CAD/CZK|Canadian dollar, Czech koruna|fx|fx|5|998||
CADJPY|CAD/JPY|Canadian dollar, Japanese yen|fx|fx|3|82||
CADMXN|CAD/MXN|Canadian dollar, Mexican peso|fx|fx|5|850||
CADNOK|CAD/NOK|Canadian dollar, Norwegian krone|fx|fx|5|1758||
CADPLN|CAD/PLN|Canadian dollar, Polish zloty|fx|fx|5|6143||
CADTRY|CAD/TRY|Canadian dollar, Turkish lira|fx|fx|3|3139||
CCJUSDT|Cameco token|CCJ, a token that follows the share, day and night|share|crypto|2|1388||ccj
CVNAUSDT|Carvana token|CVNA, a token that follows the share, day and night|share|crypto|2|1000||cvna
CATUSDT|Caterpillar token|CAT, a token that follows the share, day and night|share|crypto|2|1000||cat
CXMTUSDT|ChangXin Memory Technologies token|CXMT, a token that follows the share, day and night|share|crypto|2|1000||cxmt
CHTR|Charter|CHTR, share|share|stock|2|1237||chtr
CHFDKK|CHF/DKK|Swiss franc, Danish krone|fx|fx|5|918||
CHFHUF|CHF/HUF|Swiss franc, Hungarian forint|fx|fx|3|800||
CHFJPY|CHF/JPY|Swiss franc, Japanese yen|fx|fx|3|92||
CHFMXN|CHF/MXN|Swiss franc, Mexican peso|fx|fx|3|453||
CHFNOK|CHF/NOK|Swiss franc, Norwegian krone|fx|fx|5|1786||
CHFPLN|CHF/PLN|Swiss franc, Polish zloty|fx|fx|5|6176||
CHFSEK|CHF/SEK|Swiss franc, Swedish krona|fx|fx|5|1070||
CHFSGD|CHF/SGD|Swiss franc, Singapore dollar|fx|fx|5|903||
CHFTRY|CHF/TRY|Swiss franc, Turkish lira|fx|fx|3|3167||
CHFZAR|CHF/ZAR|Swiss franc, South African rand|fx|fx|3|294||
CIENUSDT|Ciena token|CIEN, a token that follows the share, day and night|share|crypto|2|1000||cien
CSCO|Cisco|CSCO, share|share|stock|2|612||csco
C|Citigroup|C, share|share|stock|2|2285||c
NETUSDT|Cloudflare token|NET, a token that follows the share, day and night|share|crypto|2|1000||net
CME|CME Group|CME, share|share|stock|2|659||cme
KO|Coca-Cola|KO, share|share|stock|2|866||ko
CMCSA|Comcast|CMCSA, share|share|stock|2|1765||cmcsa
CEGUSDT|Constellation Energy token|CEG, a token that follows the share, day and night|share|crypto|2|1000||ceg
CRMLUSDT|Critical Metals token|CRML, a token that follows the share, day and night|share|crypto|2|1482||crml
CSX|CSX|CSX, share|share|stock|2|1196||csx
CVS|CVS Health|CVS, share|share|stock|2|872||cvs
CZKPLN|CZK/PLN|Czech koruna, Polish zloty|fx|fx|5|6971||
DDOGUSDT|Datadog token|DDOG, a token that follows the share, day and night|share|crypto|2|1000||ddog
DKKCZK|DKK/CZK|Danish krone, Czech koruna|fx|fx|5|1689||
DKKHUF|DKK/HUF|Danish krone, Hungarian forint|fx|fx|3|1481||
DKKJPY|DKK/JPY|Danish krone, Japanese yen|fx|fx|3|845||
DKKPLN|DKK/PLN|Danish krone, Polish zloty|fx|fx|5|6865||
DKKSGD|DKK/SGD|Danish krone, Singapore dollar|fx|fx|5|1606||
DKKZAR|DKK/ZAR|Danish krone, South African rand|fx|fx|5|979||
DKNGUSDT|DraftKings token|DKNG, a token that follows the share, day and night|share|crypto|2|1320||dkng
ETNUSDT|Eaton token|ETN, a token that follows the share, day and night|share|crypto|2|1664||etn
EBAY|eBay|EBAY, share|share|stock|2|810||ebay
LLY|Eli Lilly|LLY, share|share|stock|2|693||lly
XLEUSDT|Energy Select Sector SPDR Fund token|XLE, a token that follows the share, day and night|share|crypto|2|1000||xle
EQTUSDT|EQT token|EQT, a token that follows the share, day and night|share|crypto|2|1000||eqt
EQIX|Equinix|EQIX, share|share|stock|2|784||eqix
EURAUD|EUR/AUD|Euro, Australian dollar|fx|fx|5|84||
EURCAD|EUR/CAD|Euro, Canadian dollar|fx|fx|5|75||
EURCHF|EUR/CHF|Euro, Swiss franc|fx|fx|5|137||
EURCZK|EUR/CZK|Euro, Czech koruna|fx|fx|3|956||
EURDKK|EUR/DKK|Euro, Danish krone|fx|fx|5|655||
EURHKD|EUR/HKD|Euro, Hong Kong dollar|fx|fx|5|383||
EURHUF|EUR/HUF|Euro, Hungarian forint|fx|fx|3|730||
EURMXN|EUR/MXN|Euro, Mexican peso|fx|fx|3|384||
EURNOK|EUR/NOK|Euro, Norwegian krone|fx|fx|5|731||
EURNZD|EUR/NZD|Euro, New Zealand dollar|fx|fx|5|87||
EURPLN|EUR/PLN|Euro, Polish zloty|fx|fx|5|3064||
EURSEK|EUR/SEK|Euro, Swedish krona|fx|fx|5|2249||
EURSGD|EUR/SGD|Euro, Singapore dollar|fx|fx|5|455||
EURTRY|EUR/TRY|Euro, Turkish lira|fx|fx|3|2111||
EURZAR|EUR/ZAR|Euro, South African rand|fx|fx|5|315||
XOM|ExxonMobil|XOM, share|share|stock|2|737||xom
FLEXUSDT|Flex token|FLEX, a token that follows the share, day and night|share|crypto|2|1000||flex
F|Ford|F, share|share|stock|2|11067||f
FTNT|Fortinet|FTNT, share|share|stock|2|8057||ftnt
FUTU|Futu Holdings|FUTU, share|share|stock|2|2021||futu
GBPAUD|GBP/AUD|British pound, Australian dollar|fx|fx|5|82||
GBPCAD|GBP/CAD|British pound, Canadian dollar|fx|fx|5|81||
GBPCHF|GBP/CHF|British pound, Swiss franc|fx|fx|5|104||
GBPCZK|GBP/CZK|British pound, Czech koruna|fx|fx|3|969||
GBPDKK|GBP/DKK|British pound, Danish krone|fx|fx|5|1189||
GBPHUF|GBP/HUF|British pound, Hungarian forint|fx|fx|3|732||
GBPILS|GBP/ILS|British pound, Israeli shekel|fx|fx|5|788||
GBPMXN|GBP/MXN|British pound, Mexican peso|fx|fx|3|387||
GBPNOK|GBP/NOK|British pound, Norwegian krone|fx|fx|5|1717||
GBPNZD|GBP/NZD|British pound, New Zealand dollar|fx|fx|5|82||
GBPPLN|GBP/PLN|British pound, Polish zloty|fx|fx|5|6106||
GBPSEK|GBP/SEK|British pound, Swedish krona|fx|fx|5|1002||
GBPSGD|GBP/SGD|British pound, Singapore dollar|fx|fx|5|1162||
GBPTRY|GBP/TRY|British pound, Turkish lira|fx|fx|3|3098||
GBPZAR|GBP/ZAR|British pound, South African rand|fx|fx|3|225||
GILD|Gilead|GILD, share|share|stock|2|740||gild
GTLBUSDT|GitLab token|GTLB, a token that follows the share, day and night|share|crypto|2|1000||gtlb
XAUAUD|Gold in Australian dollars|One ounce in Australian dollars|metal|metal|2|156|XAU/USD|
XAUEUR|Gold in euro|One ounce in euro|metal|metal|2|100|XAU/USD|
XAUGBP|Gold in pounds|One ounce in British pounds|metal|metal|2|100|XAU/USD|
HANMIUSDT|Hanmi Semiconductor token|HANMI, a token that follows the share, day and night|share|crypto|2|1000||hanmi
HKDJPY|HKD/JPY|Hong Kong dollar, Japanese yen|fx|fx|3|1226||
HD|Home Depot|HD, share|share|stock|2|526||hd
HUFJPY|HUF/JPY|Hungarian forint, Japanese yen|fx|fx|5|730||
HUTUSDT|Hut 8 token|HUT, a token that follows the share, day and night|share|crypto|2|1000||hut
HYUNDAIUSDT|Hyundai Motor token|HYUNDAI, a token that follows the share, day and night|share|crypto|2|1000||hyundai
IBM|IBM|IBM, share|share|stock|2|776||ibm
INTC|Intel|INTC, share|share|stock|2|4418||intc
IBKRUSDT|Interactive Brokers token|IBKR, a token that follows the share, day and night|share|crypto|2|1000||ibkr
INTU|Intuit|INTU, share|share|stock|2|1002||intu
ISRG|Intuitive Surgical|ISRG, share|share|stock|2|1041||isrg
IONQUSDT|IonQ token|IONQ, a token that follows the share, day and night|share|crypto|2|1000||ionq
IQ|iQIYI|IQ, share|share|stock|4|300||iq
EIDOUSDT|iShares Indonesia ETF token|EIDO, a token that follows the share, day and night|share|crypto|2|1255||eido
JD|JD.com|JD, share|share|stock|2|6087||jd
JNJ|Johnson & Johnson|JNJ, share|share|stock|2|588||jnj
BEKE|KE Holdings|BEKE, share|share|stock|2|7629||beke
HK1888USDT|Kingboard Laminates (1888.HK) token|HK1888, a token that follows the share, day and night|share|crypto|2|1654||hk1888
KLACUSDT|KLA token|KLAC, a token that follows the share, day and night|share|crypto|2|1000||klac
KODEX200USDT|KODEX 200 ETF token|KODEX200, a token that follows the share, day and night|share|crypto|2|1344||kodex200
KUAISHOUUSDT|Kuaishou Technology token|KUAISHOU, a token that follows the share, day and night|share|crypto|2|1000||kuaishou
LRCXUSDT|Lam Research token|LRCX, a token that follows the share, day and night|share|crypto|2|1000||lrcx
XPBUSD|Lead|In US dollars|metal|metal|2|1719||
HK0992USDT|Lenovo Group (0992.HK) token|HK0992, a token that follows the share, day and night|share|crypto|2|1266||hk0992
LGELECTRONICSUSDT|LG Electronics token|LGELECTRONICS, a token that follows the share, day and night|share|crypto|2|1000||lgelectronics
LI|Li Auto|LI, share|share|stock|2|24629||li
LIN|Linde|LIN, share|share|stock|2|621||lin
LMT|Lockheed Martin|LMT, share|share|stock|2|808||lmt
MARAUSDT|MARA token|MARA, a token that follows the share, day and night|share|crypto|2|1012||mara
MA|Mastercard|MA, share|share|stock|2|663||ma
MCD|McDonald’s|MCD, share|share|stock|2|448||mcd
MDTUSDT|Medtronic token|MDT, a token that follows the share, day and night|share|crypto|2|1343||mdt
MEITUANUSDT|Meituan token|MEITUAN, a token that follows the share, day and night|share|crypto|2|1000||meituan
MRK|Merck|MRK, share|share|stock|2|844||mrk
MDLZ|Mondelez|MDLZ, share|share|stock|2|1102||mdlz
MS|Morgan Stanley|MS, share|share|stock|2|684||ms
MPUSDT|MP Materials token|MP, a token that follows the share, day and night|share|crypto|2|1000||mp
MSTUUSDT|MSTU token|MSTU, a token that follows the share, day and night|share|crypto|2|1000||mstu
MXNJPY|MXN/JPY|Mexican peso, Japanese yen|fx|fx|5|541||
NAVERUSDT|Naver token|NAVER, a token that follows the share, day and night|share|crypto|2|1000||naver
NTES|NetEase|NTES, share|share|stock|2|1286||ntes
EDU|New Oriental|EDU, share|share|stock|2|24104||edu
XNIUSD|Nickel|In US dollars|metal|metal|2|794||
NKE|Nike|NKE, share|share|stock|2|3195||nke
NIO|NIO|NIO, share|share|stock|2|8273||nio
NOKDKK|NOK/DKK|Norwegian krone, Danish krone|fx|fx|5|2466||
NOKJPY|NOK/JPY|Norwegian krone, Japanese yen|fx|fx|5|1695||
NOKSEK|NOK/SEK|Norwegian krone, Swedish krona|fx|fx|5|2616||
NVOUSDT|Novo Nordisk token|NVO, a token that follows the share, day and night|share|crypto|2|1490||nvo
SMRUSDT|NuScale Power token|SMR, a token that follows the share, day and night|share|crypto|2|1980||smr
NZDCAD|NZD/CAD|New Zealand dollar, Canadian dollar|fx|fx|5|194||
NZDCHF|NZD/CHF|New Zealand dollar, Swiss franc|fx|fx|5|247||
NZDCZK|NZD/CZK|New Zealand dollar, Czech koruna|fx|fx|5|1124||
NZDDKK|NZD/DKK|New Zealand dollar, Danish krone|fx|fx|5|1417||
NZDHUF|NZD/HUF|New Zealand dollar, Hungarian forint|fx|fx|3|895||
NZDJPY|NZD/JPY|New Zealand dollar, Japanese yen|fx|fx|3|132||
NZDMXN|NZD/MXN|New Zealand dollar, Mexican peso|fx|fx|5|558||
NZDNOK|NZD/NOK|New Zealand dollar, Norwegian krone|fx|fx|5|1880||
NZDPLN|NZD/PLN|New Zealand dollar, Polish zloty|fx|fx|5|6272||
NZDSEK|NZD/SEK|New Zealand dollar, Swedish krona|fx|fx|5|1166||
NZDSGD|NZD/SGD|New Zealand dollar, Singapore dollar|fx|fx|5|1003||
NZDTRY|NZD/TRY|New Zealand dollar, Turkish lira|fx|fx|3|3262||
NZDZAR|NZD/ZAR|New Zealand dollar, South African rand|fx|fx|5|544||
OXYUSDT|Occidental Petroleum token|OXY, a token that follows the share, day and night|share|crypto|2|1000||oxy
OKLOUSDT|Oklo token|OKLO, a token that follows the share, day and night|share|crypto|2|1091||oklo
ONDSUSDT|Ondas token|ONDS, a token that follows the share, day and night|share|crypto|2|1830||onds
ORCL|Oracle|ORCL, share|share|stock|2|4399||orcl
PANWUSDT|Palo Alto Networks token|PANW, a token that follows the share, day and night|share|crypto|2|1000||panw
PYPL|PayPal|PYPL, share|share|stock|2|5793||pypl
PAYPUSDT|PayPay token|PAYP, a token that follows the share, day and night|share|crypto|2|1000||payp
PDD|PDD (Temu)|PDD, share|share|stock|2|1308||pdd
PEP|PepsiCo|PEP, share|share|stock|2|586||pep
PFE|Pfizer|PFE, share|share|stock|2|3100||pfe
PM|Philip Morris|PM, share|share|stock|2|770||pm
PLNDKK|PLN/DKK|Polish zloty, Danish krone|fx|fx|5|6860||
PLNHUF|PLN/HUF|Polish zloty, Hungarian forint|fx|fx|3|6743||
PLNJPY|PLN/JPY|Polish zloty, Japanese yen|fx|fx|3|6107||
PLNSEK|PLN/SEK|Polish zloty, Swedish krona|fx|fx|5|7009||
PG|Procter & Gamble|PG, share|share|stock|2|530||pg
BITOUSDT|ProShares Bitcoin Strategy ETF token|BITO, a token that follows the share, day and night|share|crypto|2|1000||bito
QNTXUSDT|QNTX token|QNTX, a token that follows the share, day and night|share|crypto|2|1000||qntx
RDWUSDT|Redwire token|RDW, a token that follows the share, day and night|share|crypto|2|3815||rdw
REGN|Regeneron|REGN, share|share|stock|2|658||regn
RIVNUSDT|Rivian Automotive token|RIVN, a token that follows the share, day and night|share|crypto|2|1673||rivn
RLX|RLX Technology|RLX, share|share|stock|2|21362||rlx
LYTEUSDT|Roundhill Photonics & Optics ETF token|LYTE, a token that follows the share, day and night|share|crypto|2|1483||lyte
RUMUSDT|Rumble token|RUM, a token that follows the share, day and night|share|crypto|2|1818||rum
SAMSUNGEMUSDT|Samsung Electro-Mechanics token|SAMSUNGEM, a token that follows the share, day and night|share|crypto|2|1000||samsungem
SAMSUNGUSDT|Samsung Electronics token|SAMSUNG, a token that follows the share, day and night|share|crypto|2|1000||samsung
STXXUSDT|Seagate token|STXX, a token that follows the share, day and night|share|crypto|2|1000||stxx
SEKDKK|SEK/DKK|Swedish krona, Danish krone|fx|fx|5|1747||
SEKJPY|SEK/JPY|Swedish krona, Japanese yen|fx|fx|5|972||
SEKPLN|SEK/PLN|Swedish krona, Polish zloty|fx|fx|5|6972||
NOWUSDT|ServiceNow token|NOW, a token that follows the share, day and night|share|crypto|2|1000||now
SGDHKD|SGD/HKD|Singapore dollar, Hong Kong dollar|fx|fx|5|1186||
SGDJPY|SGD/JPY|Singapore dollar, Japanese yen|fx|fx|3|463||
HK0625USDT|SHEIN (0625.HK) token|HK0625, a token that follows the share, day and night|share|crypto|2|1000||hk0625
SHOPUSDT|Shopify token|SHOP, a token that follows the share, day and night|share|crypto|2|1192||shop
XAGAUD|Silver in Australian dollars|One ounce in Australian dollars|metal|metal|3|436||
XAGEUR|Silver in euro|One ounce in euro|metal|metal|3|389||
XAGGBP|Silver in pounds|One ounce in British pounds|metal|metal|3|393||
XAGJPY|Silver in yen|One ounce in Japanese yen|metal|metal|2|382||
SKHYNIXUSDT|SK hynix token|SKHYNIX, a token that follows the share, day and night|share|crypto|2|1000||skhynix
SNOWUSDT|Snowflake token|SNOW, a token that follows the share, day and night|share|crypto|2|1000||snow
SOFIUSDT|SoFi Technologies token|SOFI, a token that follows the share, day and night|share|crypto|2|1772||sofi
SONYUSDT|Sony Group token|SONY, a token that follows the share, day and night|share|crypto|2|1310||sony
XBIUSDT|SPDR S&P Biotech ETF token|XBI, a token that follows the share, day and night|share|crypto|2|1000||xbi
URNMUSDT|Sprott Uranium Miners ETF token|URNM, a token that follows the share, day and night|share|crypto|2|1000||urnm
SBUX|Starbucks|SBUX, share|share|stock|2|666||sbux
STMUSDT|STMicroelectronics token|STM, a token that follows the share, day and night|share|crypto|2|1523||stm
STRCUSDT|Strategy Stretch Preferred token|STRC, a token that follows the share, day and night|share|crypto|2|1000||strc
SNPSUSDT|Synopsys token|SNPS, a token that follows the share, day and night|share|crypto|2|3611||snps
TMUS|T-Mobile US|TMUS, share|share|stock|2|889||tmus
TAL|TAL Education Group|TAL, share|share|stock|2|24138||tal
TEMUSDT|Tempus AI token|TEM, a token that follows the share, day and night|share|crypto|2|1165||tem
HK0700USDT|Tencent Holdings (0700.HK) token|HK0700, a token that follows the share, day and night|share|crypto|2|1000||hk0700
TME|Tencent Music|TME, share|share|stock|2|4483||tme
TERUSDT|Teradyne token|TER, a token that follows the share, day and night|share|crypto|2|1000||ter
TXNUSDT|Texas Instruments token|TXN, a token that follows the share, day and night|share|crypto|2|1000||txn
TMO|Thermo Fisher|TMO, share|share|stock|2|717||tmo
TRYDKK|TRY/DKK|Turkish lira, Danish krone|fx|fx|5|4236||
TRYJPY|TRY/JPY|Turkish lira, Japanese yen|fx|fx|5|4029||
TRYZAR|TRY/ZAR|Turkish lira, South African rand|fx|fx|5|4517||
TSM|TSMC|TSM, share|share|stock|2|2313||tsm
TWSTUSDT|Twist Bioscience token|TWST, a token that follows the share, day and night|share|crypto|2|1281||twst
UBERUSDT|Uber Technologies token|UBER, a token that follows the share, day and night|share|crypto|2|1000||uber
PATHUSDT|UiPath token|PATH, a token that follows the share, day and night|share|crypto|2|1260||path
UNH|UnitedHealth|UNH, share|share|stock|2|528||unh
UNITREEUSDT|Unitree Robotics token|UNITREE, a token that follows the share, day and night|share|crypto|2|1000||unitree
UPS|UPS|UPS, share|share|stock|2|616||ups
USDAED|USD/AED|US dollar, UAE dirham|fx|fx|5|636||
USDAMD|USD/AMD|US dollar, Armenian dram|fx|fx|3|3115||
USDAOA|USD/AOA|US dollar, Angolan kwanza|fx|fx|3|11390||
USDARS|USD/ARS|US dollar, Argentine peso|fx|fx|2|29211||
USDBDT|USD/BDT|US dollar, Bangladeshi taka|fx|fx|3|64400||
USDBHD|USD/BHD|US dollar, Bahraini dinar|fx|fx|5|3690||
USDBND|USD/BND|US dollar, Brunei dollar|fx|fx|5|531||
USDBRL|USD/BRL|US dollar, Brazilian real|fx|fx|5|1199||
USDCLP|USD/CLP|US dollar, Chilean peso|fx|fx|2|10888||
USDCNH|USD/CNH|US dollar, Chinese yuan, offshore|fx|fx|5|434|DXY|
USDCNY|USD/CNY|US dollar, Chinese yuan|fx|fx|5|4017||
USDCOP|USD/COP|US dollar, Colombian peso|fx|fx|2|7626||
USDCZK|USD/CZK|US dollar, Czech koruna|fx|fx|3|922||
USDDKK|USD/DKK|US dollar, Danish krone|fx|fx|5|800||
USDDZD|USD/DZD|US dollar, Algerian dinar|fx|fx|3|5529||
USDEGP|USD/EGP|US dollar, Egyptian pound|fx|fx|3|50998||
USDGHS|USD/GHS|US dollar, Ghanaian cedi|fx|fx|5|52837||
USDGTQ|USD/GTQ|US dollar, Guatemalan quetzal|fx|fx|5|12080||
USDHKD|USD/HKD|US dollar, Hong Kong dollar|fx|fx|5|402||
USDHNL|USD/HNL|US dollar, Honduran lempira|fx|fx|3|12075||
USDHUF|USD/HUF|US dollar, Hungarian forint|fx|fx|3|686||
USDIDR|USD/IDR|US dollar, Indonesian rupiah|fx|fx|2|3058||
USDILS|USD/ILS|US dollar, Israeli shekel|fx|fx|5|738||
USDINR|USD/INR|US dollar, Indian rupee|fx|fx|3|19981||
USDIQD|USD/IQD|US dollar, Iraqi dinar|fx|fx|2|26603||
USDISK|USD/ISK|US dollar, Icelandic krona|fx|fx|3|1551||
USDKES|USD/KES|US dollar, Kenyan shilling|fx|fx|3|37691||
USDKRW|USD/KRW|US dollar, South Korean won|fx|fx|2|1055||
USDKWD|USD/KWD|US dollar, Kuwaiti dinar|fx|fx|5|12134||
USDKZT|USD/KZT|US dollar, Kazakh tenge|fx|fx|3|6233||
USDLBP|USD/LBP|US dollar, Lebanese pound|fx|fx|2|3331||
USDLKR|USD/LKR|US dollar, Sri Lankan rupee|fx|fx|3|30824||
USDMAD|USD/MAD|US dollar, Moroccan dirham|fx|fx|5|9349||
USDMXN|USD/MXN|US dollar, Mexican peso|fx|fx|5|332||
USDMYR|USD/MYR|US dollar, Malaysian ringgit|fx|fx|5|441||
USDNGN|USD/NGN|US dollar, Nigerian naira|fx|fx|2|8846||
USDNOK|USD/NOK|US dollar, Norwegian krone|fx|fx|5|1668|DXY|
USDNPR|USD/NPR|US dollar, Nepalese rupee|fx|fx|3|11881||
USDPHP|USD/PHP|US dollar, Philippine peso|fx|fx|3|6018||
USDPKR|USD/PKR|US dollar, Pakistani rupee|fx|fx|3|11845||
USDPLN|USD/PLN|US dollar, Polish zloty|fx|fx|5|6059||
USDQAR|USD/QAR|US dollar, Qatari riyal|fx|fx|5|15896||
USDRON|USD/RON|US dollar, Romanian leu|fx|fx|5|805||
USDSAR|USD/SAR|US dollar, Saudi riyal|fx|fx|5|215||
USDSEK|USD/SEK|US dollar, Swedish krona|fx|fx|5|953|DXY|
USDSGD|USD/SGD|US dollar, Singapore dollar|fx|fx|5|787|DXY|
USDSYP|USD/SYP|US dollar, Syrian pound|fx|fx|3|3551||
USDTHB|USD/THB|US dollar, Thai baht|fx|fx|3|7086||
USDTMT|USD/TMT|US dollar, Turkmen manat|fx|fx|5|12072||
USDTND|USD/TND|US dollar, Tunisian dinar|fx|fx|5|12075||
USDTRY|USD/TRY|US dollar, Turkish lira|fx|fx|3|1197||
USDTWD|USD/TWD|US dollar, Taiwan dollar|fx|fx|3|285||
USDUAH|USD/UAH|US dollar, Ukrainian hryvnia|fx|fx|3|6759||
USDUGX|USD/UGX|US dollar, Ugandan shilling|fx|fx|2|4959||
USDVND|USD/VND|US dollar, Vietnamese dong|fx|fx|2|6750||
USDVUV|USD/VUV|US dollar, Vanuatu vatu|fx|fx|3|12075||
USDXOF|USD/XOF|US dollar, West African franc|fx|fx|3|10373||
USDZAR|USD/ZAR|US dollar, South African rand|fx|fx|5|176||
GDXUSDT|VanEck Gold Miners ETF token|GDX, a token that follows the share, day and night|share|crypto|2|1000||gdx
VZ|Verizon|VZ, share|share|stock|2|1614||vz
VRTX|Vertex|VRTX, share|share|stock|2|789||vrtx
VRTUSDT|Vertiv token|VRT, a token that follows the share, day and night|share|crypto|2|1000||vrt
VKTXUSDT|Viking Therapeutics token|VKTX, a token that follows the share, day and night|share|crypto|2|1644||vktx
VIPS|Vipshop Holdings|VIPS, share|share|stock|2|1997||vips
V|Visa|V, share|share|stock|2|744||v
WMT|Walmart|WMT, share|share|stock|2|944||wmt
DISUSDT|Walt Disney token|DIS, a token that follows the share, day and night|share|crypto|2|1000||dis
WFC|Wells Fargo|WFC, share|share|stock|2|2049||wfc
HK1810USDT|Xiaomi (1810.HK) token|HK1810, a token that follows the share, day and night|share|crypto|2|1000||hk1810
XPEV|XPeng|XPEV, share|share|stock|2|3407||xpev
YUMC|Yum China|YUMC, share|share|stock|2|2232||yumc
ZARJPY|ZAR/JPY|South African rand, Japanese yen|fx|fx|5|2029||
ZCSHUSDT|ZCSH token|ZCSH, a token that follows the share, day and night|share|crypto|2|1402||zcsh
XZNUSD|Zinc|In US dollars|metal|metal|2|993||
ZSUSDT|Zscaler token|ZS, a token that follows the share, day and night|share|crypto|2|1179||zs
ZTO|ZTO Express|ZTO, share|share|stock|2|2273||zto`,
  /* Binance: coin and digits, by the money it is priced in, the most traded first */
  binance: {
    USDT: 'USDC:5 SOL:2 USD1:5 ZEC:1 U:5 XRP:4 HOME:5 RLUSD:4 SOXLB:2 BNB:1 NVDAB:2 ONDO:4 HYPE:2 ANTB:2 NEAR:3 TRX:4 INIT:5 STRK:5 ENA:4 DOGE:5 SNDKB:2 UNI:3 PEPE:8 WLD:4 SOXSB:2 ADA:4 LTC:2 BMT:5 SUI:4 KAT:5 GOOGLB:2 XAUT:2 BCH:1 LINK:3 MMT:4 MSTRB:2 TAO:1 HUMA:5 FDUSD:4 CRCLB:2 SPCXB:2 INTCB:2 ALGO:4 FRAX:4 EDEN:5 币安人生:4 MUB:2 FET:4 PUMP:6 GTC:5 TRUMP:3 AAVE:2 ENSO:3 CFG:4 ARB:4 RWUSD:4 INJ:3 EUR:4 USDE:4 AVAX:3 HBAR:5 MANTRA:5 XPL:5 XUSD:4 SKY:5 GRAM:3 XLM:4 SNXXB:2 FOGO:5 NIL:5 SHIB:8 BANK:4 KORUB:2 FIL:4 ALLO:4 QNT:2 SKHYB:2 TSLAB:2 RESOLV:5 ICP:3 POL:5 MARSCOIN:4 OP:4 FF:5 QQQB:2 AT:4 ASTER:4 WLFI:4 STO:4 SAHARA:5 RENDER:3 WBTC:2 COINB:2 VANA:3 牛来:5 EGLD:3 DASH:2 DYM:5 AERO:4 LISTA:4 DOT:3 SAPIEN:5 NBISB:2 TIA:4 PENGU:6 PHA:4 BFUSD:4 PLUME:5 ZRO:3 CRWVB:2 MON:6 SYRUP:4 ETHFI:4 EWYB:2 SENT:5 MUBARAK:5 CKB:6 ETC:2 MINIMAXB:2 BEAMX:6 TQQQB:2 FORM:4 EIGEN:4 MORPHO:3 BTTC:8 APT:4 NOT:6 F:6 ZK:5 ROBO:5 PROM:3 GIGGLE:2 JUP:4 GALA:6 BNCB:2 JTO:4 ZKC:5 ANIME:6 ASTSB:2 ZAMA:5 SXT:5 W:5 TREE:4 BONK:8 MANTA:5 CRV:4 NIGHT:5 PENDLE:3 ATOM:3 MRVLB:2 CAKE:3 VIRTUAL:4 STX:4 LUNA:5 USDS:4 ZIL:6 MEGA:5 AR:3 OPG:4 LDO:4 TNSR:4 MUUB:2 AMDB:2 GPS:5 LUNC:8 KITE:4 BARD:4 GENIUS:4 VET:6 MAGIC:4 MRNAB:2 SEI:5 LITEB:2 BMNRB:2 JST:5 AVA:4 CITY:3 AMZNB:2 CHIP:5 S:5 RKLBB:2 PYTH:5 KAVA:5 PREDICT:4 ZKP:4 C:4 FLUX:4 RE:4 ARPA:5 API3:4 PARTI:4 PSG:3 APE:4 SKDDB:2 LA:4 AVGOB:2 CBRSB:2 SHELL:5 BLUR:5 BIGTIME:5 WIF:4 IRENB:2 ZEN:3 SPYB:2 IO:4 WBETH:2 RARE:5 2Z:5 RAY:4 BREV:4 MBL:6 SKL:5 AXTIB:2 IMX:4 KAIA:5 SNX:4 FLOKI:8 MIRA:5 EUL:3 OPEN:4 0G:4 AUCTION:3 AIXBT:5 HOODB:2 SOMI:4 RUNE:3 DODO:5 LUMIA:4 WOO:5 MEME:6 AIGENSYN:5 LSK:4 TWT:4 COMP:2 ORCA:3 SPK:6 1000CHEEMS:6 USUAL:5 KMNO:5 CFX:5 ORDI:3 CETUS:5 BIO:5 SAND:5 STRAX:5 AAPLB:2 NOM:6 XTZ:4 ORCLB:2 SPELL:7 BABAB:2 LINEA:6 MITO:5 NFLXB:2 SUPER:4 AAOIB:2 WCT:5 SHAZB:2 ALT:5 TOWNS:6 METAB:2 QNTB:2 ERA:4 CHZ:5 PORTAL:5 AWE:5 HEMI:5 CELR:6 ACE:4 JUV:3 ROSE:5 RSR:6 BROCCOLI714:5 HMSTR:7 GUN:6 ESP:5 MSFTB:2 TSMB:2 NEIRO:8 ONE:6 CATI:5 ONG:5 KAITO:4 TRB:2 SIGN:5 EURI:4 ACT:5 COHRB:2 HYPER:4 SQQQB:2 WAL:5 COW:4 TST:5 PROVE:4 G:5 MET:4 BERA:4 INTWB:2 BEB:2 IOTA:4 NXPC:4 RED:5 YGG:5 RLC:4 ENS:2 NMR:2 NEXO:3 PLTRB:2 CELO:5 ARK:4 OPN:4 NEWT:5 SCR:5 DEXE:3 SAGA:5 MOVE:6 MINA:5 RAD:3 ADX:4 SOXXB:2 OG:3 HAEDAL:5 BOME:7 REZ:6 ALPINE:4 ZBT:4 GRT:5 ASTR:6 BABY:5 SOPH:7 AI:4 GSB:2 BB:5 THETA:4 AXS:3 RONIN:4 AGLD:4 GNO:2 ZHIPUB:2 TUT:5 CYBER:3 MASK:3 XVG:6 VTHO:6 A:4 IQ:6 WIN:8 SOLV:6 BAT:4 DYDX:5 METIS:2 SUN:5 GMX:2 SYN:5 RVN:6 BNSOL:1 CRWDB:2 ARMB:2 IOTX:6 ENJ:5 BANANAS31:6 COTI:5 ARKM:4 USARB:2 OGN:5 SUSHI:4 AXL:4 KERNEL:4 USTC:5 AMP:6 AVNT:4 PORTO:3 SSV:3 ONT:5 BANANA:3 DRAMB:2 KSTRB:2 YB:4 LPT:3 BEL:4 THE:4 TURBO:6 CVX:3 DOGS:8 DCR:2 POLYX:5 PIXEL:5 QTUM:3 KGST:6 ALICE:4 ME:5 ACM:3 STXB:2 NEO:3 ATM:3 GAS:3 TKO:4 JOE:4 ILV:3 1MBABYDOGE:7 MAV:5 FIDA:5 LAYER:4 BAR:3 JASMY:5 QCOMB:2 MANA:4 LAZIO:3 C98:5 HOT:6 ANKR:5 CHR:5 RIF:4 PEOPLE:5 ALABB:2 BRKBB:2 DJTB:2 XEC:8 FTT:4 FLOW:5 ZHONGJIB:2 XIAOMIB:2 YFI:0 1INCH:4 KNC:4 TLM:6 CTSI:5 MVLLB:2 POPMARTB:2 CYPHB:2 EDU:4 AUDIO:5 SMHB:2 PUNDIX:4 IOST:6 STEEM:5 ASMLB:2 REQ:4 ID:4 HIVE:4 BAND:4 ACH:5 BICO:5 AMATB:2 MTL:4 DIA:4 SMCIB:2 QI:6 GEVB:2 LLYB:2 BOTB:2 DUSK:4 WAXP:5 ZRX:4 XAI:5 TURTLE:4 CGPT:5 T:5 1000SATS:8 COOKIE:5 GMT:5 SC:6 RDDTB:2 CTK:4 SLP:6 GLM:4 USDEB:2 ASR:3 XVS:3 GIGADEVB:2 1000CAT:6 UVXYB:2 AEVO:5 DOLO:5 DGB:5 OSMO:4 WDCB:2 FLNCB:2 TFUEL:5 POWR:4 LQTY:4 BNT:4 HIMSB:2 SECZB:2 CRDOB:2 HOLO:4 SFP:4 SKUUB:2 SANTOS:3 FWDIB:2 APPB:2 BSPB:2 KSM:2 ARTYB:2 UMA:4 RPL:3 FRHCB:2 AGPUB:2 IBMB:2 PENGB:2 CVC:5 GLWB:2 HPEB:2 VSTB:2 XNO:3 PDDB:2 NOKB:2 AMCB:2 GPROB:2 EWJB:2 IBITB:2 BBB:2 EWTB:2 JPMB:2 ZMB:2 TENCENTB:2 COSTB:2 QKC:6 GMEB:2 DELLB:2 WENB:2 CRMB:2 BYDB:2 NUB:2 TTWOB:2 TUSD:4 IWMB:2 EWZB:2 ADBEB:2 MDBB:2 MELIB:2 TMFB:2 EWZSB:2 IGVB:2 PYPLB:2',
    USDC: 'BTC:2 ETH:2 SOL:2 USD1:4 ZEC:1 U:5 XRP:4 HOME:5 BNB:1 ONDO:4 HYPE:2 NEAR:3 TRX:4 INIT:5 STRK:5 ENA:4 DOGE:5 UNI:3 PEPE:8 WLD:4 ADA:4 LTC:2 BMT:5 SUI:4 KAT:5 XAUT:2 BCH:1 LINK:3 MMT:4 TAO:1 FDUSD:4 ALGO:4 EDEN:5 币安人生:4 PAXG:2 FET:4 PUMP:6 TRUMP:3 AAVE:2 ENSO:3 CFG:4 ARB:4 INJ:3 EUR:4 USDE:4 AVAX:3 HBAR:5 MANTRA:5 XPL:5 SKY:5 GRAM:3 XLM:4 FOGO:5 NIL:5 SHIB:8 BANK:4 FIL:4 ALLO:4 RESOLV:5 ICP:3 POL:5 MARSCOIN:4 OP:4 FF:5 AT:4 ASTER:4 WLFI:4 STO:4 SAHARA:5 RENDER:3 牛来:5 EGLD:3 DASH:2 DYM:5 AERO:4 LISTA:4 DOT:3 SAPIEN:5 TIA:4 PENGU:6 PHA:4 BFUSD:4 PLUME:5 ZRO:3 MON:6 SYRUP:4 ETHFI:4 SENT:5 MUBARAK:5 CKB:6 ETC:2 BEAMX:6 FORM:4 EIGEN:4 MORPHO:3 APT:4 NOT:6 ZK:5 ROBO:5 GIGGLE:2 JUP:4 GALA:6 JTO:4 ZKC:5 ANIME:6 ZAMA:5 W:5 TREE:4 BONK:8 MANTA:5 CRV:4 NIGHT:5 PENDLE:3 ATOM:3 CAKE:3 VIRTUAL:4 STX:4 LUNA:5 MEGA:5 AR:3 OPG:4 LDO:4 GPS:5 LUNC:8 KITE:4 BARD:4 GENIUS:4 VET:6 SEI:5 CHIP:5 S:5 PYTH:5 PREDICT:4 ZKP:4 C:4 FLUX:4 RE:4 API3:4 PARTI:4 APE:4 SHELL:5 BLUR:5 WIF:4 ZEN:3 IO:4 RARE:5 2Z:5 RAY:4 IMX:4 KAIA:5 SNX:4 FLOKI:8 MIRA:5 EUL:3 OPEN:4 0G:4 SOMI:4 RUNE:3 MEME:6 AIGENSYN:5 TWT:4 COMP:2 ORCA:3 SPK:6 1000CHEEMS:6 USUAL:5 KMNO:5 CFX:5 ORDI:3 CETUS:5 BIO:5 SAND:5 NOM:6 XTZ:4 LINEA:6 MITO:5 WCT:5 ALT:5 TOWNS:6 ERA:4 CHZ:5 HEMI:5 ACE:4 ROSE:5 RSR:6 BROCCOLI714:5 HMSTR:7 GUN:6 ESP:5 NEIRO:8 CATI:5 KAITO:4 TRB:2 SIGN:5 EURI:4 ACT:5 HYPER:4 WAL:5 COW:4 TST:5 PROVE:4 MET:4 BERA:4 IOTA:4 NXPC:4 RED:5 YGG:5 ENS:2 OPN:4 NEWT:5 SAGA:5 MINA:5 HAEDAL:5 BOME:7 REZ:6 ZBT:4 GRT:5 BABY:5 SOPH:7 BB:5 THETA:4 AXS:3 TUT:5 XVG:6 SOLV:6 DYDX:5 SYN:5 BANANAS31:6 COTI:5 ARKM:4 KERNEL:4 AVNT:4 SSV:3 ONT:5 BANANA:3 YB:4 THE:4 TURBO:6 CVX:3 DOGS:8 PIXEL:5 NEO:3 1MBABYDOGE:7 LAYER:4 PEOPLE:5 1INCH:4 TLM:6 ACH:5 CGPT:5 1000SATS:8 GMT:5 1000CAT:6 OSMO:4 HOLO:4 UMA:4',
    BTC: 'ETH:5 SOL:7 ZEC:5 XRP:8 BNB:5 NEAR:8 TRX:8 DOGE:8 UNI:7 WLD:8 ADA:8 LTC:6 SUI:8 BCH:6 LINK:7 PAXG:5 FET:8 ARB:8 INJ:7 AVAX:7 HBAR:8 FIL:8 WBTC:4 DOT:8 STX:8 NEXO:8',
    ETH: 'SOL:5 ZEC:4 XRP:7 BNB:4 TRX:8 ADA:7 LTC:5 LINK:6 AAVE:5 ARB:7 XLM:8 WBETH:4',
    BNB: 'SOL:4 TRX:7 POL:7 CAKE:6',
    EUR: 'BTC:2 ETH:2 SOL:2 XRP:4 BNB:1 NEAR:3 TRX:4 DOGE:5 PEPE:8 WLD:4 ADA:4 LTC:2 SUI:4 BCH:1 LINK:3 AVAX:3 XLM:4 SHIB:8 ICP:3 POL:5 WLFI:4 RENDER:3 EGLD:3 DOT:3 APT:4 ATOM:3 VET:6 S:5 WIN:8',
    FDUSD: 'BTC:2 ETH:2 SOL:2 XRP:4 BNB:1 ENA:4 DOGE:5 PEPE:8 WLD:4 ADA:4 LTC:2 SUI:4 BCH:1 LINK:3 TAO:1 TRUMP:3 INJ:3 AVAX:3 GRAM:3 SHIB:8 FIL:4 POL:5 FF:5 DOT:3 ZRO:3 ETC:2 EIGEN:4 APT:4 ERA:4',
    TRY: 'USDC:2 BTC:0 ETH:0 SOL:1 USD1:2 U:2 XRP:2 HOME:3 BNB:0 ONDO:2 HYPE:0 NEAR:1 TRX:3 INIT:3 STRK:3 ENA:3 DOGE:3 UNI:1 PEPE:8 WLD:2 ADA:2 LTC:0 BMT:3 SUI:2 KAT:4 XAUT:0 BCH:0 LINK:1 MMT:2 TAO:0 HUMA:3 FDUSD:2 ALGO:3 EDEN:3 PAXG:0 FET:2 PUMP:4 TRUMP:1 AAVE:0 ENSO:1 CFG:3 ARB:2 INJ:1 AVAX:1 HBAR:3 MANTRA:4 XPL:3 SKY:3 GRAM:2 XLM:3 FOGO:3 NIL:3 SHIB:7 BANK:3 FIL:2 ALLO:2 RESOLV:4 ICP:1 POL:3 MARSCOIN:2 OP:2 FF:3 AT:3 ASTER:2 WLFI:3 STO:3 SAHARA:4 RENDER:1 VANA:1 EGLD:1 DASH:0 DYM:4 AERO:2 LISTA:2 DOT:1 SAPIEN:3 TIA:2 PENGU:4 PHA:2 PLUME:3 ZRO:1 MON:4 SYRUP:3 ETHFI:2 SENT:4 MUBARAK:3 CKB:4 ETC:1 BEAMX:4 FORM:2 EIGEN:3 MORPHO:2 APT:2 NOT:4 F:4 ZK:3 ROBO:3 GIGGLE:0 JUP:2 GALA:4 JTO:2 ZKC:3 ANIME:4 SXT:4 W:4 TREE:2 BONK:7 MANTA:3 CRV:2 NIGHT:3 PENDLE:1 ATOM:1 CAKE:2 VIRTUAL:2 STX:2 LUNA:3 ZIL:4 MEGA:3 AR:2 OPG:2 LDO:2 TNSR:2 GPS:3 LUNC:6 KITE:3 BARD:2 GENIUS:2 VET:4 MAGIC:2 SEI:3 CITY:1 CHIP:4 S:3 PYTH:3 ZKP:3 C:3 RE:2 ARPA:4 API3:2 PARTI:2 PSG:2 APE:2 LA:2 SHELL:3 BLUR:3 WIF:3 IO:3 RARE:4 2Z:3 RAY:2 BREV:2 SKL:3 SNX:2 FLOKI:6 MIRA:3 EUL:1 OPEN:3 0G:3 AUCTION:1 AIXBT:3 SOMI:2 DODO:4 LUMIA:3 MEME:4 AIGENSYN:3 TWT:2 COMP:0 ORCA:1 SPK:4 USUAL:3 CFX:3 ORDI:1 CETUS:3 BIO:3 SAND:3 STRAX:3 NOM:5 XTZ:2 SPELL:5 LINEA:4 MITO:3 SUPER:2 WCT:3 ALT:3 TOWNS:5 ERA:2 CHZ:3 PORTAL:4 HEMI:4 ACE:3 JUV:2 ROSE:4 RSR:4 HMSTR:5 GUN:4 ESP:3 NEIRO:5 ONE:5 CATI:3 KAITO:3 TRB:0 SIGN:3 ACT:4 HYPER:2 WAL:3 COW:2 TST:3 PROVE:2 G:3 MET:2 BERA:3 IOTA:3 NXPC:2 RED:3 ENS:1 NMR:1 ARK:2 OPN:2 NEWT:3 SCR:3 SAGA:3 MINA:3 RAD:2 OG:1 HAEDAL:3 BOME:5 REZ:4 ALPINE:2 ZBT:2 GRT:3 BABY:3 SOPH:5 AI:2 BB:4 THETA:3 AXS:1 RONIN:2 CYBER:1 MASK:2 XVG:4 A:2 SOLV:4 DYDX:3 METIS:0 SUN:4 RVN:5 ENJ:3 COTI:4 ARKM:3 OGN:3 SUSHI:2 AXL:2 KERNEL:2 USTC:4 AMP:4 AVNT:2 PORTO:2 ONT:3 BANANA:0 YB:2 LPT:1 BEL:2 THE:3 TURBO:4 DOGS:6 POLYX:3 PIXEL:3 QTUM:1 ALICE:2 ME:3 ACM:2 NEO:1 ATM:2 1MBABYDOGE:5 MAV:2 FIDA:3 LAYER:2 BAR:2 JASMY:3 MANA:2 LAZIO:2 HOT:5 ANKR:4 PEOPLE:3 XEC:7 TLM:4 EDU:2 AUDIO:4 ID:3 ACH:4 XAI:4 TURTLE:2 1000SATS:6 GMT:3 SLP:5 ASR:2 1000CAT:5 AEVO:3 DOLO:3 HOLO:3 SANTOS:2 UMA:2 USDT:2',
    BRL: 'USDC:4 BTC:0 ETH:2 SOL:1 XRP:3 BNB:0 NEAR:2 DOGE:4 PEPE:8 ADA:3 LTC:1 SUI:2 LINK:2 AVAX:2 SHIB:8 POL:4 RENDER:2 USDT:4',
    JPY: 'BTC:0 ETH:0 SOL:0 XRP:2 BNB:0 NEAR:1 TRX:2 DOGE:2 PEPE:7 ADA:2 LTC:0 SUI:2 BCH:0 LINK:0 TAO:0 FET:2 TRUMP:0 XLM:2 SHIB:6 POL:2 SAPIEN:3 APT:2 GIGGLE:0 USDS:1 SEI:2 MEME:5 TRB:0 IOTX:4 LPT:1',
    U: 'BTC:2 ETH:2 SOL:2 USD1:4 ZEC:1 XRP:4 RLUSD:4 BNB:1 NEAR:3 TRX:4 ENA:4 DOGE:5 UNI:3 PEPE:8 WLD:4 ADA:4 LTC:2 SUI:4 KAT:5 XAUT:2 BCH:1 LINK:3 TAO:1 币安人生:4 PAXG:2 FET:4 PUMP:6 TRUMP:3 AAVE:2 ARB:4 AVAX:3 XPL:5 GRAM:3 XLM:4 ASTER:4 WLFI:4 APT:4 GIGGLE:2 NIGHT:5 MEGA:5 CHIP:5 RE:4 ORDI:3 BIO:5 OPN:4 ENJ:5 AVNT:4 KGST:6',
    'USD1': 'BTC:2 ETH:2 SOL:2 ZEC:1 XRP:4 BNB:1 NEAR:3 TRX:4 ENA:4 DOGE:5 UNI:3 PEPE:8 ADA:4 LTC:2 SUI:4 XAUT:2 BCH:1 LINK:3 TAO:1 币安人生:4 PAXG:2 TRUMP:3 AVAX:3 XPL:5 GRAM:3 XLM:4 ASTER:4 WLFI:4 CHIP:5 RE:4 OPN:4',
    IDR: 'USDC:0 BTC:0 ETH:0 SOL:0 U:0 XRP:0 BNB:0 ONDO:0 DOGE:0 WLD:0 ADA:0 SUI:0 TAO:0 ARB:0 AVAX:0 HBAR:1 GRAM:0 POL:0 ASTER:0 RENDER:0 MANTA:0 VIRTUAL:0 ZIL:1 WIF:0 FLOKI:2 SCR:1 DOGS:2 TKO:2 USDT:0',
    THB: 'USDC:2 BTC:0 ETH:0 SOL:2 XRP:2 BNB:2 ASTER:2 PLUME:3 USDT:2',
    USD: 'USDC:5 BTC:2 ETH:2 SOL:2 U:5 BNB:1 USDT:5',
    MXN: 'USDC:3 BTC:0 ETH:0 SOL:0 USDT:3',
    ARS: 'USDC:1 BTC:0 ETH:0 USDT:1',
    USDS: 'BTC:2 ETH:2',
    XRP: 'TRX:4',
    ZAR: 'USDT:4',
    COP: 'USDT:0',
    EURI: 'EUR:4',
    SOL: 'BNSOL:4',
    RLUSD: 'XRP:4',
    KZT: 'USDT:1',
    AED: 'USDT:4'
  },
  coins: {"BTC":"Bitcoin","ETH":"Ethereum","BNB":"BNB","SOL":"Solana","XRP":"XRP","DOGE":"Dogecoin","ADA":"Cardano","TRX":"Tron","AVAX":"Avalanche","LINK":"Chainlink","DOT":"Polkadot","SHIB":"Shiba Inu","LTC":"Litecoin","BCH":"Bitcoin Cash","NEAR":"NEAR Protocol","UNI":"Uniswap","ICP":"Internet Computer","APT":"Aptos","PEPE":"Pepe","ETC":"Ethereum Classic","XLM":"Stellar","HBAR":"Hedera","FIL":"Filecoin","ATOM":"Cosmos","ARB":"Arbitrum","OP":"Optimism","INJ":"Injective","SUI":"Sui","VET":"VeChain","GRT":"The Graph","AAVE":"Aave","SKY":"Sky (Maker)","RUNE":"THORChain","ALGO":"Algorand","THETA":"Theta","S":"Sonic","SEI":"Sei","TIA":"Celestia","IMX":"Immutable","STX":"Stacks","LDO":"Lido","WIF":"dogwifhat","BONK":"Bonk","FLOKI":"Floki","JUP":"Jupiter","PYTH":"Pyth Network","ENA":"Ethena","ONDO":"Ondo","WLD":"Worldcoin","RENDER":"Render","FET":"Fetch.ai","TAO":"Bittensor","POL":"Polygon","ZEC":"Zcash","DASH":"Dash","A":"Vaulta (EOS)","NEO":"Neo","QTUM":"Qtum","IOTA":"IOTA","XTZ":"Tezos","KAVA":"Kava","ZIL":"Zilliqa","ENJ":"Enjin Coin","SAND":"The Sandbox","MANA":"Decentraland","AXS":"Axie Infinity","GALA":"Gala","APE":"ApeCoin","CHZ":"Chiliz","CRV":"Curve","COMP":"Compound","SNX":"Synthetix","YFI":"yearn.finance","SUSHI":"SushiSwap","1INCH":"1inch","BAT":"Basic Attention Token","ZRX":"0x","KSM":"Kusama","CELO":"Celo","ROSE":"Oasis","HOT":"Holo","RVN":"Ravencoin","ONE":"Harmony","DYDX":"dYdX","GMX":"GMX","PENDLE":"Pendle","CAKE":"PancakeSwap","TWT":"Trust Wallet","ENS":"Ethereum Name Service","MASK":"Mask Network","AR":"Arweave","STRK":"Starknet","ZK":"ZKsync","ZRO":"LayerZero","W":"Wormhole","NOT":"Notcoin","DOGS":"Dogs","TRUMP":"Official Trump","PENGU":"Pudgy Penguins","VIRTUAL":"Virtuals Protocol","EIGEN":"EigenCloud","ETHFI":"ether.fi","BLUR":"Blur","ORDI":"Ordinals","1000SATS":"1000 Sats","JTO":"Jito","MANTA":"Manta Network","ALT":"AltLayer","BOME":"Book of Meme","MEME":"Memecoin","PEOPLE":"ConstitutionDAO","LUNC":"Terra Classic","LUNA":"Terra","PAXG":"PAX Gold","XAUT":"Tether Gold","USDC":"USD Coin","FDUSD":"First Digital USD","WBTC":"Wrapped Bitcoin","WBETH":"Wrapped Beacon ETH","BNSOL":"Binance Staked SOL","QNT":"Quant","EGLD":"MultiversX","FLOW":"Flow","MINA":"Mina","GLM":"Golem","ANKR":"Ankr","SKL":"SKALE","API3":"API3","RSR":"Reserve Rights","SUPER":"SuperVerse","HYPE":"Hyperliquid","ASTER":"Aster","WLFI":"World Liberty Financial","PUMP":"Pump.fun","KAITO":"Kaito","BERA":"Berachain","MORPHO":"Morpho","CFX":"Conflux","JASMY":"JasmyCoin","CKB":"Nervos","TURBO":"Turbo","NEIRO":"Neiro","HMSTR":"Hamster Kombat","IO":"io.net","RAY":"Raydium","ORCA":"Orca","RONIN":"Ronin","GAS":"Gas","ONT":"Ontology","LSK":"Lisk","DCR":"Decred","DGB":"DigiByte","ZEN":"Horizen","WAXP":"WAX","IOTX":"IoTeX","KAIA":"Kaia","BTTC":"BitTorrent","WIN":"WINkLink","JST":"JUST","SUN":"Sun","XVG":"Verge","STEEM":"Steem","HIVE":"Hive","AUDIO":"Audius","LPT":"Livepeer","FLUX":"Flux","ACH":"Alchemy Pay","C98":"Coin98","WOO":"WOO","ID":"SPACE ID","EDU":"Open Campus","CYBER":"Cyber","ARKM":"Arkham","NMR":"Numeraire","GNO":"Gnosis","RPL":"Rocket Pool","SSV":"ssv.network","CVX":"Convex","LQTY":"Liquity","TRB":"Tellor","BAND":"Band","UMA":"UMA","KNC":"Kyber Network","BNT":"Bancor","DODO":"DODO","COTI":"COTI","CELR":"Celer","CTSI":"Cartesi","TFUEL":"Theta Fuel","VTHO":"VeThor","NIL":"Nillion","LAYER":"Solayer","RED":"RedStone","MOVE":"Movement","ME":"Magic Eden","USUAL":"Usual","AIXBT":"aixbt","SPELL":"Spell","SYN":"Synapse","PORTAL":"Portal","PIXEL":"Pixels","XAI":"Xai","ACE":"Fusionist","REZ":"Renzo","BB":"BounceBit","LISTA":"Lista DAO","BANANA":"Banana Gun","PLUME":"Plume","LINEA":"Linea","XPL":"Plasma","MON":"Monad","ZKC":"Boundless","FF":"Falcon Finance","0G":"0G","BARD":"Lombard","MIRA":"Mira","EDEN":"OpenEden","AVNT":"Avantis","SOMI":"Somnia","PROM":"Prom"},
  shares: {"MUB":"Micron","CRCLB":"Circle Internet Group","NVDAB":"Nvidia","SNDKB":"SanDisk","TSLAB":"Tesla","SPCXB":"SpaceX","AMDB":"AMD","EWYB":"iShares MSCI South Korea ETF","INTCB":"Intel","MSTRB":"Strategy (MicroStrategy)","LITEB":"Lumentum","METAB":"Meta (Facebook)","MSFTB":"Microsoft","PLTRB":"Palantir Technologies","QQQB":"Invesco QQQ Trust (Nasdaq 100)","CBRSB":"Cerebras Systems","COINB":"Coinbase","DRAMB":"Roundhill Memory ETF","GLWB":"Corning","GOOGLB":"Alphabet (Google)","NBISB":"Nebius Group","QCOMB":"Qualcomm","SOXLB":"Semiconductors 3x ETF","SPYB":"SPDR S&P 500 ETF","WDCB":"Western Digital","SKHYB":"SK hynix (US)","AAOIB":"Applied Optoelectronics","ARMB":"Arm","AVGOB":"Broadcom","BABAB":"Alibaba","HOODB":"Robinhood Markets","IBMB":"IBM","MRVLB":"Marvell Technology","NOKB":"Nokia","TSMB":"TSMC","RKLBB":"Rocket Lab","AXTIB":"AXT","CRWVB":"CoreWeave","INTWB":"INTW","KORUB":"South Korea 3x ETF","MVLLB":"MVLL","ORCLB":"Oracle","SNXXB":"SNXX","TQQQB":"Nasdaq 3x ETF","AAPLB":"Apple","AMATB":"Applied Materials","AMZNB":"Amazon","BEB":"Bloom Energy","DELLB":"Dell Technologies","FLNCB":"Fluence Energy","GSB":"Goldman Sachs","PYPLB":"PayPal","SMHB":"VanEck Semiconductor ETF","SOXSB":"Semiconductors 3x short ETF","ASMLB":"ASML","ASTSB":"AST SpaceMobile","BMNRB":"BitMine Immersion Technologies","COHRB":"Coherent","CRDOB":"Credo Technology","IRENB":"IREN","NFLXB":"Netflix","SMCIB":"Super Micro Computer","USARB":"USA Rare Earth","ALABB":"Astera Labs","GMEB":"GameStop","DJTB":"Trump Media & Technology Group","CRWDB":"CrowdStrike","MRNAB":"Moderna","SQQQB":"Nasdaq 3x short ETF","CRMB":"Salesforce","HIMSB":"Hims & Hers Health","BNCB":"CEA Industries","GPROB":"GoPro","RDDTB":"Reddit","AGPUB":"Axe Compute","AMCB":"AMC Entertainment","CYPHB":"Cypherpunk Technologies","ADBEB":"Adobe","FWDIB":"Forward Industries","HPEB":"Hewlett Packard Enterprise","PDDB":"PDD (Temu)","SHAZB":"SharonAI","WENB":"Wendy's","ZMB":"Zoom Communications","SECZB":"SECZ","LLYB":"Eli Lilly","JPMB":"JPMorgan Chase","MDBB":"MongoDB","PENGB":"Penguin Solutions","UVXYB":"Volatility ETF","BOTB":"RoboStrategy","KSTRB":"KraneShares SSE STAR Market 50 ETF","TMFB":"US bonds 3x ETF","VSTB":"Vistra","BRKBB":"Berkshire Hathaway","APPB":"AppLovin","BSPB":"BSP","GEVB":"GE Vernova","SKDDB":"SKDD","SKUUB":"SKUU","EWJB":"iShares MSCI Japan ETF","EWTB":"iShares MSCI Taiwan ETF","EWZB":"iShares MSCI Brazil ETF","EWZSB":"iShares Brazil Small Cap ETF","IWMB":"iShares Russell 2000 ETF","MELIB":"MercadoLibre","NUB":"Nubank","ANTB":"ANT","ARTYB":"ARTY","FRHCB":"Freedom Holding","IBITB":"iShares Bitcoin ETF","IGVB":"iShares Software ETF","SOXXB":"iShares Semiconductor ETF","TTWOB":"Take-Two Interactive","TENCENTB":"Tencent","MINIMAXB":"MiniMax","ZHIPUB":"Zhipu AI","XIAOMIB":"Xiaomi","ZHONGJIB":"Zhongji Innolight","COSTB":"Costco","BYDB":"BYD","GIGADEVB":"GigaDevice Semiconductor","POPMARTB":"Pop Mart International"},
  /* tokens that were left out: the share or the coin itself is in the list, or they have only a few days of candles */
  skip: 'PEPEUSDT TENCENTUSDT YFIUSDT ALABUSDT BACUSDT LITEUSDT RDDTUSDT MDBUSDT GALAUSDT MCDUSDT APPUSDT IMXUSDT AAOIUSDT WMTUSDT UNIUSDT NUUSDT TRXUSDT EWTUSDT AVGOUSDT SPYUSDT BABAUSDT CRWVUSDT SMCIUSDT CSCOUSDT SUSHIUSDT IVVUSDT EIGENUSDT PENGUSDT MRVLUSDT PYTHUSDT FLNCUSDT NOKUSDT ALGOUSDT HIMSUSDT JASMYUSDT EWZSUSDT ADBEUSDT ZKUSDT QNTUSDT NATGASUSDT XIAOMIUSDT MINAUSDT ADAUSDT EWZUSDT TTWOUSDT WLDUSDT TAOUSDT AMCUSDT NKEUSDT KOUSDT XRPUSDT CHZUSDT SUSDT MELIUSDT GEVUSDT CYPHUSDT EGLDUSDT CRCLUSDT NFLXUSDT AXSUSDT HDUSDT NEOUSDT RAYUSDT FLOWUSDT JTOUSDT ANUUUSDT DYDXUSDT CRMUSDT KSTRUSDT MRKUSDT SHIBUSDT XLMUSDT XAUUSDT XPTUSDT PDDUSDT IBMUSDT USDEXUSDT AVAXUSDT GIGADEVUSDT BZUSDT DRAMUSDT CLUSDT LINKUSDT WENUSDT SMHUSDT HYPEUSDT MSTRUSDT CAKEUSDT RKLBUSDT PYPLUSDT PAXGUSDT MSFTUSDT FWDIUSDT RENDERUSDT ENSUSDT PFEUSDT BMNRUSDT XAGUSDT IOTAUSDT GLWUSDT NBISUSDT HOODUSDT COPPERUSDT ETHUSDT ARTYUSDT BTCUSDT ASMLUSDT GMXUSDT BATUSDT ANDDUSDT SNXUSDT COSTUSDT JNJUSDT GOOGLUSDT LLYUSDT DJTUSDT ABBVUSDT LDOUSDT KAVAUSDT ANKRUSDT CRVUSDT XPDUSDT DAMDUSDT SEIUSDT MINIMAXUSDT CRDOUSDT SPCXUSDT AAVEUSDT COMPUSDT INTCUSDT HBARUSDT DOTUSDT KAIAUSDT BNCUSDT ENAUSDT FTNTUSDT WDCUSDT NIOUSDT AMDUSDT QQQUSDT NEARUSDT ONEUSDT AXTIUSDT SKHYUSDT BRKBUSDT XOMUSDT ATOMUSDT JPMUSDT GSUSDT WUSDT WIFUSDT ARBUSDT INJUSDT IBITUSDT ZRXUSDT BEUSDT USARUSDT TSLAUSDT APTUSDT ZHONGJIUSDT PLTRUSDT PENDLEUSDT GMEUSDT AMZNUSDT STXUSDT CELOUSDT STRKUSDT DELLUSDT SOXXUSDT BOTUSDT NVDUSDT MUUSDT VETUSDT EWYUSDT ETCUSDT SECZUSDT METAUSDT TIAUSDT ZROUSDT EBAYUSDT BCHUSDT AMATUSDT CRWDUSDT ROSEUSDT 1INCHUSDT ARMUSDT GRTUSDT BONKUSDT RBLXUSDT POPMARTUSDT BSPUSDT JUPUSDT IGVUSDT QCOMUSDT FILUSDT XAUTUSDT COHRUSDT JDUSDT OPUSDT LTCUSDT ZMUSDT AMGNUSDT SNDKUSDT GPROUSDT SANDUSDT MRNAUSDT VSTUSDT AAPLUSDT MANAUSDT SHAZUSDT THETAUSDT SUIUSDT ETHFIUSDT ANTUSDT ORCLUSDT ONDOUSDT DASHUSDT FRHCUSDT IWMUSDT UNHUSDT IRENUSDT ARUSDT ZHIPUUSDT BNBUSDT RUNEUSDT AGPUUSDT COINUSDT ZECUSDT XTZUSDT DOGEUSDT CBRSUSDT ICPUSDT NVDAUSDT BYDUSDT KSMUSDT FETUSDT POLUSDT TSMUSDT API3USDT HPEUSDT EWJUSDT VUSDT SOLUSDT ZILUSDT ASTSUSDT'
};
