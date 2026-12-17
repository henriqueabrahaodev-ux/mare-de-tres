// Gera mapa.js. As costas e os países vêm do Natural Earth (domínio público); a divisão, as fronteiras, as
// proporções e as ligações pelo mar seguem medidas tiradas do tabuleiro, numa folha de 1400 x 966 px.
// Só é preciso rodar para mudar o mapa:
//   npm i --no-save world-atlas@2 topojson-client@3 polygon-clipping@0.15 && node gerar-mapa.js
const fs = require('node:fs'), path = require('node:path');
const { feature } = require('topojson-client');
const pc = require('polygon-clipping');
const mundo = structuredClone(require('world-atlas/countries-50m.json'));

// [nome, continente, posição da ficha na folha, países, quantas ilhas aparecem]. "País#Nome" é a parte cortada em CORTES.
const DIVISAO = [
  ['Alasca', 0, 92, 252, 'United States of America#Alasca,Canada#Yukon'],
  ['Groenlândia', 0, 508, 150, 'Greenland'],
  ['Mackenzie', 0, 232, 262, 'Canada#Mackenzie'],
  ['Vancouver', 0, 212, 336, 'Canada#Vancouver,United States of America#Vancouver'],
  ['Labrador', 0, 396, 340, 'Canada#Labrador'],
  ['Ottawa', 0, 308, 344, 'Canada#Ottawa'],
  ['Nova York', 0, 342, 434, 'United States of America#Nova York'],
  ['Califórnia', 0, 236, 412, 'United States of America#Califórnia'],
  ['México', 0, 270, 498, 'Mexico,Guatemala,Belize,Honduras,El Salvador,Nicaragua,Costa Rica,Panama'],
  ['Brasil', 1, 490, 640, 'Brazil'],
  ['Argentina/Uruguai', 1, 425, 742, 'Argentina,Uruguay,Paraguay', 2],
  ['Colômbia/Venezuela', 1, 388, 568, 'Colombia,Venezuela,Guyana,Suriname,Guiana Francesa'],
  ['Peru/Bolívia/Chile', 1, 400, 662, 'Peru,Bolivia,Chile,Ecuador', 2],
  ['Islândia', 2, 568, 266, 'Iceland'],
  ['Inglaterra', 2, 625, 326, 'United Kingdom,Ireland', 2],
  ['Suécia', 2, 738, 262, 'Norway,Sweden,Finland'],
  ['Alemanha', 2, 702, 358, 'Germany,Netherlands,Belgium,Luxembourg,Switzerland,Liechtenstein,Denmark'],
  ['Espanha/Portugal/França/Itália', 2, 664, 398, 'Spain,Portugal,France,Italy,Andorra,Monaco,San Marino,Vatican'],
  ['Polônia/Iugoslávia', 2, 744, 372, 'Poland,Czechia,Slovakia,Austria,Hungary,Slovenia,Croatia,Bosnia and Herz.,Serbia,Montenegro,Kosovo,Albania,Macedonia,Greece,Bulgaria,Romania'],
  ['Moscou', 2, 808, 328, 'Russia#Moscou,Estonia,Latvia,Lithuania,Belarus,Ukraine,Moldova'],
  ['Argélia/Nigéria', 3, 646, 504, "Morocco,W. Sahara,Algeria,Tunisia,Mauritania,Mali,Niger,Nigeria,Cameroon,Senegal,Gambia,Guinea-Bissau,Guinea,Sierra Leone,Liberia,Côte d'Ivoire,Ghana,Togo,Benin,Burkina Faso"],
  ['Egito', 3, 760, 480, 'Egypt,Libya'],
  ['Congo', 3, 744, 604, 'Eq. Guinea,Gabon,Congo,Dem. Rep. Congo,Angola,Zambia,Malawi'],
  ['Sudão', 3, 782, 536, 'Chad,Sudan,S. Sudan,Central African Rep.,Ethiopia,Eritrea,Djibouti,Somalia,Somaliland,Kenya,Uganda,Tanzania,Rwanda,Burundi'],
  ['Madagascar', 3, 848, 656, 'Madagascar'],
  ['África do Sul', 3, 757, 692, 'Mozambique,Zimbabwe,Botswana,Namibia,South Africa,Lesotho,eSwatini'],
  ['Oriente Médio', 4, 848, 462, 'Turkey,Georgia,Armenia,Azerbaijan,Saudi Arabia,Yemen,Oman,United Arab Emirates,Qatar,Kuwait,Iraq,Syria,Jordan,Lebanon,Israel,Palestine,Iran'],
  ['Aral', 4, 925, 384, 'Kazakhstan,Uzbekistan,Turkmenistan,Kyrgyzstan,Tajikistan'],
  ['Omsk', 4, 890, 306, 'Russia#Omsk'],
  ['Dudinka', 4, 960, 280, 'Russia#Dudinka'],
  ['Sibéria', 4, 1080, 228, 'Russia#Sibéria'],
  ['Tchita', 4, 1072, 340, 'Russia#Tchita'],
  ['Mongólia', 4, 1064, 388, 'Mongolia'],
  ['Vladivostok', 4, 1226, 256, 'Russia#Vladivostok', 2],
  ['China', 4, 1062, 448, 'China,South Korea,North Korea,Hong Kong,Macao'],
  ['Índia', 4, 962, 496, 'India,Pakistan,Afghanistan,Nepal,Bhutan,Bangladesh,Siachen Glacier'],
  ['Japão', 4, 1234, 488, 'Japan', 4],
  ['Vietnã', 4, 1058, 516, 'Vietnam,Laos,Cambodia,Thailand,Myanmar,Malaysia#Vietnã'],
  ['Bornéu', 5, 1145, 656, 'Indonesia#Bornéu,Malaysia#Bornéu,Brunei', 2],
  ['Sumatra', 5, 1072, 670, 'Indonesia#Sumatra', 2],
  ['Nova Guiné', 5, 1272, 684, 'Indonesia#Nova Guiné,Papua New Guinea'],
  ['Austrália', 5, 1230, 780, 'Australia', 2],
];

// Pontos de referência: longitude e latitude de um lugar, e onde ele fica na folha.
const PONTOS = [
  // América do Norte
  [-156.5, 71.4, 69, 201], [-168, 65.6, 25, 259], [-166.8, 68.4, 31, 233], [-166, 61.5, 31, 295], [-164.5, 54.7, 40, 344], [-150, 61.2, 91, 292],
  [-136.4, 68.9, 135, 228], [-124, 60, 182, 306], [-135.5, 59.7, 127, 308], [-123, 49, 187, 381], [-124.4, 40.4, 178, 425], [-120.5, 34.5, 190, 456],
  [-117.1, 32.5, 204, 466], [-109.5, 23, 243, 508], [-94.8, 60, 296, 306], [-102, 60, 267, 306], [-101.4, 49, 268, 381], [-95.2, 49.2, 294, 380],
  [-79.8, 51.2, 355, 366], [-82.3, 55.2, 345, 341], [-78, 62.4, 365, 287], [-70, 61, 398, 299], [-64.5, 60.4, 417, 303], [-67.7, 58.3, 402, 318],
  [-55.7, 52.5, 451, 353], [-60, 46, 429, 401], [-65.6, 43.5, 412, 411], [-64.3, 48.8, 416, 380], [-70, 41.7, 393, 421], [-81, 25.2, 360, 499],
  [-89.2, 29.1, 314, 483], [-94.8, 29.3, 296, 481], [-97.2, 25.9, 291, 497], [-106.5, 31.8, 247, 469], [-103, 36.5, 261, 447], [-94.5, 33.6, 298, 464],
  [-87, 21.5, 335, 514], [-90.3, 21, 321, 516], [-94.5, 18.2, 302, 526], [-105.6, 20.4, 261, 519], [-95, 16.2, 300, 536], [-83.2, 15, 348, 538],
  [-83.6, 10.9, 350, 555], [-77.4, 8.6, 357, 565], [-94.5, 72, 299, 191], [-84.9, 69.7, 340, 215], [-86, 66.5, 327, 243], [-91, 63.4, 313, 281],
  [-109, 68, 242, 238], [-124.5, 70, 171, 210],
  // Groenlândia e Islândia
  [-33, 83.6, 530, 73], [-11.5, 81.4, 592, 105], [-73, 78.2, 411, 157], [-58, 75.5, 447, 176], [-54, 70, 466, 200], [-44, 59.8, 493, 274],
  [-52, 64, 468, 238], [-22, 70.2, 560, 213], [-37.5, 65.7, 520, 240], [-20, 75, 569, 170], [-24.5, 65.5, 551, 265], [-13.6, 65, 584, 270], [-19, 63.4, 562, 281],
  // Europa
  [-5, 58.6, 607, 282], [-2, 57.5, 626, 292], [-5.7, 50.1, 604, 361], [1.7, 52.7, 645, 335], [1.4, 51.2, 643, 352], [-10.2, 51.7, 579, 346], [-7.3, 55.3, 595, 313],
  [-4.7, 48.4, 645, 380], [2.5, 51.1, 674, 364], [-9.2, 43, 629, 406], [-9, 37, 628, 437], [-5.6, 36, 642, 442], [-2.2, 36.7, 655, 439], [3.2, 42.3, 679, 412],
  [18.5, 40, 738, 429], [15.8, 38, 728, 439], [12.4, 45.4, 715, 402], [10.6, 57.7, 706, 328], [8.5, 55, 696, 342], [5.5, 59, 687, 305], [7, 58, 695, 316],
  [26, 71.1, 772, 209], [14.5, 67.5, 726, 247], [9, 63.8, 701, 283], [13.3, 55.4, 718, 342], [18.8, 59.6, 735, 314], [24, 65.8, 758, 262], [22.9, 59.9, 753, 310],
  [30, 59.9, 781, 310], [20, 54.6, 742, 349], [14.2, 53.9, 720, 353], [24, 57, 757, 332], [31, 70.3, 790, 224], [41, 66.9, 824, 250], [32.5, 67, 790, 251],
  [40, 65, 822, 274], [44, 66, 831, 257], [43.5, 68.5, 833, 235], [34, 44.4, 798, 406], [39, 47.2, 819, 393], [30.7, 46.4, 785, 397], [28, 43, 774, 415],
  [29, 41.2, 780, 428], [41.5, 41.5, 829, 419], [22.5, 36.5, 758, 440], [19.4, 42, 741, 423], [26.3, 39, 770, 437], [30.5, 36.5, 787, 446], [36, 36.6, 807, 445],
  [34.2, 31.3, 800, 471],
  // África
  [10, 37.3, 698, 439], [10, 34, 704, 457], [19, 30.3, 741, 475], [22, 32.9, 750, 464], [30, 31.3, 780, 470], [-5.9, 35.8, 641, 449], [-9.7, 30, 613, 463],
  [-14.5, 26, 590, 480], [-17, 21, 586, 500], [-17.5, 14.7, 586, 533], [-7.6, 4.4, 629, 578], [0, 5.6, 655, 573], [6, 4.3, 683, 576], [8.8, -0.7, 697, 600],
  [13.2, -8.8, 714, 628], [11.8, -17.3, 709, 652], [18.4, -34.2, 734, 747], [20, -34.8, 740, 751], [31, -29.9, 793, 718], [35.5, -24, 805, 697],
  [34.8, -20, 801, 680], [40.8, -15, 822, 640], [40.5, -10.5, 823, 627], [39.3, -6.8, 818, 608], [42.5, -0.4, 836, 583], [51.3, 11.8, 865, 543],
  [43.2, 11.6, 830, 547], [39.5, 15.5, 815, 523], [36.9, 22, 805, 500], [32.6, 29.8, 795, 479], [15, 23, 719, 496], [24, 19.5, 757, 511],
  [49.3, -12, 857, 628], [45.2, -25.5, 841, 687], [44, -20, 833, 665], [50.4, -15.5, 862, 643],
  // Oriente Médio e Ásia
  [44, 12.7, 835, 540], [59.8, 22.5, 897, 502], [56.3, 26.3, 882, 487], [48, 29.7, 854, 474], [61.6, 25.2, 905, 491], [54, 17, 872, 527], [50.5, 46.8, 860, 393],
  [54, 37, 877, 444], [49, 37.7, 858, 443], [50, 40.3, 861, 421], [69.5, 73, 937, 185], [66.8, 69.5, 925, 215], [54, 68.7, 875, 233], [78, 72.3, 956, 189],
  [80.5, 73.5, 967, 192], [104, 77.7, 1064, 115], [109, 73.5, 1073, 187], [113, 76, 1103, 143], [120, 73, 1120, 178], [127, 73.5, 1148, 175], [136, 71.5, 1175, 200],
  [140.5, 72.7, 1215, 188], [150, 71.5, 1240, 210], [161, 69.5, 1278, 226], [170, 69.9, 1300, 220], [190, 66, 1374, 258], [177.5, 64.7, 1337, 259],
  [179.5, 62.3, 1333, 292], [170.3, 60, 1300, 310], [156.7, 51, 1249, 370], [155.6, 56, 1244, 335], [163, 62, 1275, 292], [151, 59.5, 1235, 315], [143, 59.3, 1205, 316],
  [137.5, 54, 1190, 348], [141, 53, 1215, 355], [132, 43.2, 1181, 416], [142.7, 54.3, 1222, 354], [142, 46, 1222, 407], [126.5, 34.5, 1155, 455], [129.3, 35.3, 1167, 451],
  [121.3, 39, 1138, 435], [118, 39, 1123, 438], [122.5, 37.3, 1143, 447], [121.8, 31, 1138, 475], [114, 22.3, 1092, 510], [109.3, 12.5, 1087, 543], [104.8, 8.6, 1073, 556],
  [100.5, 13.5, 1055, 542], [104, 1.4, 1067, 584], [98.3, 8, 1050, 563], [96.5, 16.5, 1035, 528], [92.3, 20.8, 1021, 505], [80.3, 15.5, 976, 530], [77.5, 8.1, 965, 558],
  [73.8, 15.5, 952, 532], [70, 21, 939, 508], [67, 24.8, 927, 494], [88, 49.2, 1003, 386], [119.8, 46.7, 1128, 395], [105, 41.6, 1060, 418], [99, 52, 1048, 366],
  [86.7, 49, 985, 396], [135, 48.3, 1188, 385], [123, 53.5, 1140, 356], [69, 55.3, 933, 343], [50, 51.7, 860, 369], [49, 46.6, 854, 394], [61, 34, 905, 455], [74, 37.4, 957, 442],
  [97.3, 28.2, 1040, 480], [130.7, 31.1, 1192, 528], [131, 34, 1200, 503], [140.8, 35.7, 1241, 494], [141, 41.4, 1243, 474], [140.2, 41.5, 1237, 470], [145.5, 43.3, 1262, 461], [141.8, 45.4, 1245, 451],
  // Oceania
  [95.3, 5.6, 1042, 642], [105.7, -5.8, 1099, 692], [105.3, -6.8, 1098, 703], [114.5, -8.5, 1145, 716], [109, 1.5, 1122, 655], [117, 7, 1162, 630], [119, 5, 1173, 640],
  [116, -4, 1152, 682], [110.2, -2.9, 1127, 675], [118, 1, 1169, 657], [125, 1.6, 1203, 656], [120, 1, 1179, 660], [119.5, -5.5, 1176, 691], [122.8, -4.8, 1192, 685],
  [131, -1, 1218, 663], [134, -0.8, 1235, 662], [135, -3.3, 1240, 677], [141, -2.6, 1265, 669], [147.8, -6, 1302, 692], [150.8, -10.5, 1329, 715], [144.5, -7.7, 1293, 701],
  [137.8, -8.4, 1257, 701], [142.5, -9.2, 1280, 709], [114.1, -22, 1141, 763], [123.5, -17.3, 1180, 745], [126.8, -14, 1200, 729], [130.8, -12.3, 1223, 717], [136.8, -12.3, 1243, 722],
  [139.5, -17.6, 1259, 745], [142.5, -10.8, 1268, 715], [146, -19, 1289, 752], [153.5, -28, 1320, 795], [150, -37.3, 1304, 843], [146.4, -39.1, 1289, 850], [137.8, -32.7, 1247, 818],
  [131.2, -31.5, 1215, 809], [123.5, -34, 1182, 820], [115, -34.3, 1147, 822], [115.7, -31.5, 1150, 810], [113.5, -26, 1141, 778], [144.7, -40.8, 1281, 861], [148.2, -40.9, 1297, 862], [146.8, -43.6, 1290, 877],
  // América do Sul
  [-71.7, 12.4, 382, 546], [-61, 9.5, 431, 560], [-57, 6, 451, 575], [-51.5, 4.3, 477, 583], [-50, 0, 478, 605], [-44, -2.5, 510, 612], [-35.3, -5.3, 557, 630],
  [-38.5, -13, 538, 658], [-42, -22.9, 526, 705], [-46.3, -24, 502, 710], [-48.6, -27.6, 492, 728], [-52.2, -32.2, 470, 763], [-57.6, -38, 453, 782], [-62, -39, 428, 791],
  [-63.7, -42.5, 420, 812], [-67.5, -46, 402, 838], [-65.8, -47.8, 411, 845], [-68.8, -52, 396, 874], [-65.2, -54.7, 413, 898], [-74.5, -50, 370, 862], [-75.5, -46.7, 363, 839],
  [-73.5, -37, 374, 783], [-71.6, -33, 383, 760], [-70.5, -23.5, 387, 715], [-70.3, -18.3, 391, 697], [-76.2, -14, 363, 665], [-81.3, -4.7, 337, 622], [-78.8, 1.4, 347, 595], [-77.3, 4, 355, 583],
];

// Cortes dos países grandes, já na folha. Cada área tira sua parte do que sobrou; a sem área fica com o resto.
const LINHA_OMSK = [[944, 170], [948, 235], [951, 243], [946, 252], [938, 258], [919, 259], [915, 275], [914, 297], [921, 308], [931, 316], [950, 315], [965, 317], [978, 325], [990, 335], [1003, 342], [1009, 357], [1002, 367], [1010, 370], [1019, 375]];
const CORTES = {
  'United States of America': [
    ['Alasca', [[-60, 150], [200, 150], [200, 307], [-60, 307], [-60, 400], [60, 400], [100, 320], [126, 307], [60, 307], [-60, 306]]],
    ['Vancouver', [[110, 306], [184, 306], [184, 374], [110, 374]]],
    ['Califórnia', [[150, 370], [294, 370], [300, 384], [314, 386], [305, 394], [302, 399], [302, 405], [310, 412], [313, 420], [308, 430], [312, 437], [316, 446], [310, 457], [307, 464], [298, 464], [295, 460], [285, 459], [273, 457], [273, 447], [260, 447], [260, 468], [247, 469], [244, 500], [150, 500]]],
    ['Nova York'],
  ],
  Canada: [
    ['Yukon', [[100, 200], [135, 200], [135, 228], [137, 247], [145, 250], [150, 262], [155, 275], [160, 285], [167, 297], [173, 300], [182, 306], [182, 307], [100, 307]]],
    ['Mackenzie', [[130, 100], [357, 100], [357, 262], [330, 306.8], [130, 306.8]]],
    ['Vancouver', [[100, 306], [267, 306], [268, 400], [100, 400]]],
    ['Labrador', [[480, 250], [353, 270], [353, 340], [356, 367], [356, 392], [359, 397], [367, 401], [377, 402], [377, 430], [480, 430]]],
    ['Ottawa'],
  ],
  Russia: [
    ['Moscou', [[690, 180], [829, 180], [829, 258], [836, 262], [842, 268], [850, 272], [856, 285], [859, 297], [855, 315], [852, 326], [858, 330], [863, 341], [859, 352], [859, 365], [861, 372], [861, 450], [690, 450]]],
    ['Omsk', [[820, 170], ...LINHA_OMSK, [1000, 400], [820, 440]]],
    ['Dudinka', [[900, 160], [976, 160], [976, 180], [978, 197], [988, 203], [985, 218], [991, 223], [999, 232], [1000, 250], [1005, 262], [1003, 280], [1012, 300], [1013, 310], [1024, 320], [1029, 332], [1018, 343], [1020, 352], [1024, 362], [1036, 364], [1048, 364], [1046, 400], [900, 400]]],
    ['Sibéria', [[960, 90], [1146, 90], [1146, 180], [1150, 200], [1142, 230], [1145, 255], [1150, 268], [1158, 273], [1168, 277], [1173, 285], [1172, 297], [1160, 306], [1147, 305], [1143, 313], [1144, 322], [1140, 334], [1120, 341], [1107, 339], [1085, 325], [1067, 310], [1066, 300], [1068, 285], [1060, 281], [1040, 274], [1030, 276], [1012, 268], [1005, 260], [960, 230]]],
    ['Tchita', [[990, 240], [1144, 240], [1144, 320], [1151, 332], [1155, 350], [1155, 358], [1150, 400], [990, 400]]],
    ['Ilhas do Ártico', [[1180, 60], [1420, 60], [1420, 180], [1180, 180]]], // fora do tabuleiro
    ['Vladivostok'],
  ],
  Malaysia: [['Vietnã', [[1000, 500], [1100, 500], [1100, 640], [1000, 640]]], ['Bornéu']],
  Indonesia: [
    ['Sumatra', [[1000, 600], [1085, 600], [1112, 690], [1147, 702], [1147, 760], [1000, 760]]],
    ['Nova Guiné', [[1212, 600], [1400, 600], [1400, 740], [1212, 740]]],
    ['Bornéu'],
  ],
};
// Ponta leste de Omsk: separa Aral da Mongólia e liga Omsk à China e à Mongólia.
const PONTA_OMSK = [[[960, 350], [978, 332], [990, 335], [1003, 342], [1009, 357], [1002, 367], [1010, 370], [1019, 375], [1007, 385], [986, 395], [977, 380], [972, 363]]];
const CALCO_CHINA = [[[986, 395], [1007, 385], [1016, 392], [1022, 404], [1000, 412], [978, 408], [976, 402]]];
// Lagos, só no desenho: não mudam quem é vizinho de quem.
const LAGOS = [
  [[[306, 395], [312, 389], [318, 384], [324, 381], [330, 383], [334, 389], [336, 393], [330, 397], [322, 395], [318, 391], [311, 394]]],
  [[[323, 402], [321, 410], [322, 419], [326, 421], [328, 415], [326, 408], [330, 402], [334, 399], [327, 399]]],
  [[[338, 400], [341, 404], [344, 411], [345, 414], [347, 408], [352, 403], [350, 399], [345, 396], [339, 397]]],
  [[[341, 421], [344, 417], [353, 414], [361, 411], [361, 413], [354, 418], [346, 423]]], [[[364, 408], [368, 405.5], [374, 404.5], [372, 408], [366, 410]]],
  [[[792, 585], [797, 584], [803, 587], [799, 594], [796, 599], [792, 596]]],
];
// Ligações pelo mar: [de, para, saída, curva, chegada], na folha. A do Pacífico sai por um lado e volta pelo outro.
const ROTAS = [
  ['Mackenzie', 'Groenlândia', 346, 222, 372, 190, 424, 172], ['Labrador', 'Groenlândia', 419, 331, 465, 305, 486, 264], ['Groenlândia', 'Islândia', 518, 233, 520, 262, 555, 267],
  ['Islândia', 'Inglaterra', 578, 272, 600, 270, 612, 284], ['Inglaterra', 'Suécia', 623, 292, 655, 258, 697, 280], ['Inglaterra', 'Alemanha', 634, 322, 672, 318, 699, 341],
  ['Inglaterra', 'Espanha/Portugal/França/Itália', 609, 359, 592, 396, 631, 423], ['Espanha/Portugal/França/Itália', 'Argélia/Nigéria', 642, 437, 642, 444, 642, 453], ['Espanha/Portugal/França/Itália', 'Egito', 723, 424, 714, 446, 720, 471], ['Polônia/Iugoslávia', 'Egito', 751, 433, 744, 455, 752, 470],
  ['Brasil', 'Argélia/Nigéria', 529, 622, 556, 578, 614, 550], ['Sudão', 'Madagascar', 830, 579, 852, 602, 855, 638], ['África do Sul', 'Madagascar', 800, 697, 824, 698, 840, 682],
  ['Vladivostok', 'Japão', 1201, 388, 1190, 440, 1240, 480], ['China', 'Japão', 1134, 480, 1172, 476, 1206, 501], ['Índia', 'Sumatra', 983, 515, 1030, 570, 1051, 646],
  ['Vietnã', 'Bornéu', 1084, 543, 1128, 578, 1147, 643], ['Sumatra', 'Austrália', 1122, 711, 1128, 740, 1155, 759], ['Bornéu', 'Nova Guiné', 1191, 672, 1218, 696, 1259, 684],
  ['Bornéu', 'Austrália', 1180, 684, 1176, 716, 1193, 741], ['Nova Guiné', 'Austrália', 1301, 698, 1304, 730, 1286, 753], ['Alasca', 'Vladivostok', 45, 255, 0, 253, 1366, 258],
];
const ROTULOS = [[286, 170], [262, 742], [640, 236], [650, 625], [945, 152], [1062, 762]]; // nomes dos continentes
const W = 1400, TOPO = 58, H = 856;

// Chapa fina (thin-plate spline): leva longitude e latitude à folha passando junto de cada ponto de referência.
const plano = ([l, f]) => [l, 1.25 * Math.log(Math.tan(Math.PI / 4 + .4 * Math.max(-58, Math.min(84, f)) * Math.PI / 180)) * 180 / Math.PI];
const U = r2 => r2 ? r2 * Math.log(r2) : 0;
const ref = PONTOS.map(p => plano(p)), n = ref.length;
const matriz = [...ref.map(([x, y], i) => [...ref.map(([u, v], j) => U((x - u) ** 2 + (y - v) ** 2) + (i === j ? 25 : 0)), 1, x, y, PONTOS[i][2], PONTOS[i][3]]),
  [...ref.map(() => 1), 0, 0, 0, 0, 0], [...ref.map(p => p[0]), 0, 0, 0, 0, 0], [...ref.map(p => p[1]), 0, 0, 0, 0, 0]];
for (let i = 0; i < n + 3; i++) {
  const p = matriz.reduce((m, r, j) => j >= i && Math.abs(r[i]) > Math.abs(matriz[m][i]) ? j : m, i);
  [matriz[i], matriz[p]] = [matriz[p], matriz[i]];
  matriz.forEach((r, j) => { if (j !== i && r[i]) { const k = r[i] / matriz[i][i]; for (let c = i; c < n + 5; c++) r[c] -= k * matriz[i][c]; } });
}
const peso = matriz.map((r, i) => [r[n + 3] / r[i], r[n + 4] / r[i]]);
const proj = p => {
  const [x, y] = plano(p), v = [0, 1].map(k => peso[n][k] + peso[n + 1][k] * x + peso[n + 2][k] * y);
  ref.forEach(([a, b], i) => { const u = U((x - a) ** 2 + (y - b) ** 2); v[0] += peso[i][0] * u; v[1] += peso[i][1] * u; });
  return v.map(c => +c.toFixed(1));
};

// Simplifica cada linha uma vez só (Douglas-Peucker), para os dois países de uma fronteira continuarem colados; depois divide as retas longas.
const { scale: [ex, ey], translate: [tx, ty] } = mundo.transform;
const simplifica = (v, tol) => {
  if (v.length < 3) return v;
  const [a, b] = [v[0], v.at(-1)], dx = b[0] - a[0], dy = b[1] - a[1], c = Math.hypot(dx, dy);
  let m = 0, k = 0;
  v.forEach((p, i) => { const d = c ? Math.abs(dx * (p[1] - a[1]) - dy * (p[0] - a[0])) / c : Math.hypot(p[0] - a[0], p[1] - a[1]); if (d > m) { m = d; k = i; } });
  return m > tol ? [...simplifica(v.slice(0, k + 1), tol).slice(0, -1), ...simplifica(v.slice(k), tol)] : [a, b];
};
mundo.arcs = mundo.arcs.map(arco => {
  let x = 0, y = 0;
  const v = simplifica(arco.map(([a, b]) => [(x += a) * ex + tx, (y += b) * ey + ty]), .16);
  return v.flatMap((p, i) => {
    if (!i) return [p];
    const q = v[i - 1], k = Math.abs(p[0] - q[0]) > 180 ? 1 : Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 3);
    return Array.from({ length: k }, (_, j) => [q[0] + (p[0] - q[0]) * (j + 1) / k, q[1] + (p[1] - q[1]) * (j + 1) / k]);
  });
});
delete mundo.transform;

// A Rússia cruza a linha de data: os pontos que vêm como -180 continuam para o leste.
const usados = new Set(DIVISAO.flatMap(d => d[4].split(',').map(s => s.split('#')[0]))), pedacos = {};
for (const { properties: { name }, geometry: g } of feature(mundo, mundo.objects.countries).features)
  if (usados.has(name)) for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
    const [l0, f0] = p[0][0];
    if (name === 'United States of America' && (l0 > 0 || f0 < 24)) continue; // Havaí e as ilhas além da linha de data
    (pedacos[name === 'France' && l0 < -20 ? 'Guiana Francesa' : name] ??= []).push(p.map(a => a.map(([l, f]) => proj([name === 'Russia' && l < -100 ? l + 360 : l, f]))));
  }
const une = v => pc.union(...v.map(p => [p]));
for (const [pais, areas] of Object.entries(CORTES)) {
  let resto = une(pedacos[pais]);
  for (const [nome, area] of areas) {
    pedacos[pais + '#' + nome] = area ? pc.intersection(resto, [area]) : resto;
    if (area) resto = pc.difference(resto, [area]);
  }
}
const folha = DIVISAO.map(([nome, , , , paises]) => {
  const r = une(paises.split(',').flatMap(p => pedacos[p] ?? (console.warn('sem dados:', p), [])));
  if (nome === 'Omsk') return pc.union(r, PONTA_OMSK);
  const s = pc.difference(nome === 'China' ? pc.union(r, CALCO_CHINA) : r, PONTA_OMSK);
  return nome === 'Aral' || nome === 'Mongólia' ? pc.difference(s, CALCO_CHINA) : s;
});

// Ficam os maiores pedaços de cada território, até o número de ilhas pedido; frestas e ilhotas saem.
const area = a => Math.abs(a.reduce((s, [x, y], i) => { const [u, v] = a[(i + 1) % a.length]; return s + x * v - u * y; }, 0)) / 2;
const regioes = folha.map((r, i) => r.filter(p => area(p[0]) > 8).sort((a, b) => area(b[0]) - area(a[0])).slice(0, DIVISAO[i][5] ?? 1).map(p => [p[0]]));
const abertos = r => r.flatMap(p => p.map(a => a.slice(0, -1)));

// Vizinhos: territórios cujas bordas correm juntas (a até 1 px) por pelo menos 5 px.
const bordas = regioes.map(r => abertos(r).flatMap(a => a.flatMap(([x, y], i) => {
  const [u, v] = a[(i + 1) % a.length], k = Math.max(1, Math.ceil(Math.hypot(u - x, v - y)));
  return Array.from({ length: k }, (_, j) => [x + (u - x) * j / k, y + (v - y) * j / k]);
})));
const juntas = (a, b) => bordas[a].filter(([x, y]) => bordas[b].some(([u, v]) => Math.abs(x - u) < 1 && Math.abs(y - v) < 1)).length;
const fronteiras = DIVISAO.flatMap((_, a) => DIVISAO.flatMap((_, b) => b > a && juntas(a, b) >= 5 ? [[a, b]] : []));

const sobe = ([x, y]) => [+x.toFixed(1), +(y - TOPO).toFixed(1)], id = nome => DIVISAO.findIndex(d => d[0] === nome);
const caminhos = regioes.map(r => abertos(pc.difference(r, ...LAGOS)).filter(a => area(a) > 8).map(a => 'M' + a.map(p => sobe(p).join(' ')).join('L') + 'Z').join(''));
const mapa = {
  W, H, rotulos: ROTULOS.map(sobe), terras: DIVISAO.map(([nome, c, x, y]) => [nome, c, ...sobe([x, y])]), fronteiras,
  rotas: ROTAS.map(([a, b, ...p]) => [id(a), id(b), ...sobe(p), ...sobe(p.slice(2)), ...sobe(p.slice(4))]), caminhos,
};
fs.writeFileSync(path.join(__dirname, 'mapa.js'), `// Gerado por gerar-mapa.js. Costas: Natural Earth, domínio público.\nconst MAPA = ${JSON.stringify(mapa)};\nif (typeof module !== 'undefined') module.exports = MAPA;\n`);
console.log(W, H, fs.statSync(path.join(__dirname, 'mapa.js')).size, 'bytes');
DIVISAO.forEach((d, i) => console.log(d[0], '->', fronteiras.flatMap(([a, b]) => a === i ? [DIVISAO[b][0]] : b === i ? [DIVISAO[a][0]] : []).join(', ')));
