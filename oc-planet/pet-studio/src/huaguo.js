// 石蛋的故乡：石台、泉眼、洞中石榻和山灯分别有自己的站位及可点击范围。
const FlowerMountain=(()=>{
 const sites={
  sofa:{spot:[.115,.72,.12],hit:[232,303,62,27]},water:{spot:[.59,.27,0],hit:[543,313,46,18]},
  bed:{spot:[.64,-.08,.096],hit:[621,275,48,18]},lamp:{spot:[1.009,.097,.18],hit:[679,324,24,36]}
 };
 const day={sky:['#b8dcd5','#f9e9c9','#fbdfba'],far:'#b0cfbe',mid:'#86b19d',deep:'#61978a',mist:'#f6efd2',
  line:'#50594a',leaf:'#547f67',leaf2:'#85a575',leaf3:'#afbd7f',moss:'#8fa676',top:'#cbd09e',trail:'#dfd4a7',
  stone:'#99a189',stoneLight:'#bec0a2',stoneDark:'#737e6e',cliff:'#82917a',wall:'#879781',deepWall:'#586e61',
  cave:'#324c46',inside:'#476157',pool:'#689f9a',fall:'#b7dfd0',spray:'#f2f8dc',fruit:'#e48e73',fruitLight:'#f5c39b'};
 const dark={sky:['#243957','#526578','#8c8290'],far:'#596f81',mid:'#486877',deep:'#3b5964',mist:'#a1b6bd',
  line:'#3a4c50',leaf:'#436b64',leaf2:'#628578',leaf3:'#899d83',moss:'#657e76',top:'#8e9d8c',trail:'#aea797',
  stone:'#76888a',stoneLight:'#93a19a',stoneDark:'#596e73',cliff:'#566e70',wall:'#687f7f',deepWall:'#4a6165',
  cave:'#293e49',inside:'#384e54',pool:'#4c7d86',fall:'#95bcc0',spray:'#d3ebe4',fruit:'#bd7b78',fruitLight:'#dca89b'};
 function fill(g,d,col,ink=null,w=1.7){const p=new Path2D(d);if(col){g.fillStyle=col;g.fill(p);}if(ink){g.lineWidth=w;g.strokeStyle=ink;g.stroke(p);}}
 function ellipse(g,x,y,rx,ry,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill();}
 function line(g,d,c,w=1.7){fill(g,d,null,c,w);}
 function stopGradient(g,y0,y1,stops){const grad=g.createLinearGradient(0,y0,0,y1);stops.forEach(([n,c])=>grad.addColorStop(n,c));return grad;}
 function cloud(g,x,y,s,p,alpha){
  g.save();g.translate(x,y);g.scale(s,s);g.globalAlpha=alpha;
  fill(g,'M-54 5 Q-40 1 -26 2 Q-26 -5 -17 -5 Q-12 -13 -3 -10 Q5 -9 7 -3 Q14 -6 20 -1 Q36 -1 52 5 Q24 7 -1 6 Q-32 9 -54 5Z',p.mist);g.restore();
 }
 function sprig(g,x,y,s,turn,p){
  g.save();g.translate(x,y);g.scale(s,s);g.rotate(turn);
  line(g,'M0 0 Q4 -5 16 -8',p.line,1);
  fill(g,'M2 -2 Q1 -9 -4 -11 Q-4 -4 2 -2Z',p.leaf2);fill(g,'M6 -5 Q10 -14 14 -13 Q15 -9 6 -5Z',p.leaf);
  fill(g,'M10 -6 Q16 -5 20 -1 Q13 0 10 -6Z',p.leaf3);g.restore();
 }
 function fruit(g,x,y,s,p){
  g.save();g.translate(x,y);g.scale(s,s);
  line(g,'M0 0 Q1 -4 2 -6',p.line,1.6);
  fill(g,'M0 1 C-4 -3 -10 -1 -9 5 Q-8 11 0 15 Q8 12 9 5 C10 0 5 -4 0 1Z',p.fruit,'#885e55',1.35);
  fill(g,'M-6 4 Q-6 0 -2 1 Q-2 3 -6 4Z',p.fruitLight);
  line(g,'M2 4 Q4 9 0 13','#a77164',.9);fill(g,'M1 0 Q4 -7 12 -5 Q9 1 1 0Z',p.leaf,p.line,1);g.restore();
 }
 function banner(g,p,n){
  fill(g,'M271 303 L276 297 L288 296 L296 303 L292 308 L273 307Z',p.stone,p.line,1.5);
  line(g,'M282 301 Q285 236 291 157','#685543',3.8);line(g,'M284 276 L289 175','#c1a17a',1.1);
  fill(g,'M291 151 L295 157 L291 162 L288 158Z','#c9a565',p.line,1);
  fill(g,'M290 163 C308 154 326 172 352 158 L343 175 L354 182 C329 195 309 174 289 186Z',n?'#aa6056':'#b85242','#714b40',1.7);
  line(g,'M293 165 C312 158 328 174 345 164 M293 182 C314 173 332 191 347 182','#edbd7c',1.15);
  g.save();g.translate(318,177);g.rotate(.08);g.fillStyle='#ffe1a2';g.font='bold 12px "KaiTi","Microsoft YaHei",serif';g.textAlign='center';g.fillText('齐 天',0,0);g.restore();
  fill(g,'M289 170 Q285 165 280 171 Q284 170 286 176 L281 181 Q289 180 291 172Z',n?'#bb7568':'#c76a51');
 }
 function flowers(g,x,y,s,p,n){
  g.save();g.translate(x,y);g.scale(s,s);
  for(const [a,b] of [[-4,-2],[4,-5],[10,-1]]){
   line(g,'M'+(a+1)+' 4 l-1 '+(b-4),p.leaf,1);for(let i=0;i<5;i++){let q=i*2*Math.PI/5;ellipse(g,a+2.1*Math.cos(q),b+1.6*Math.sin(q),1.8,1.35,n?'#d0a799':'#f9d4bd');}ellipse(g,a,b,1,1,'#dba754');
  }g.restore();
 }
 function canopy(g,x,y,s,flip,p){
  g.save();g.translate(x,y);g.scale(flip?-s:s,s);
  const outline='M-44 8 Q-53 1 -43 -7 Q-45 -16 -31 -16 Q-28 -28 -15 -23 Q-4 -35 7 -25 Q24 -30 27 -18 Q39 -20 43 -11 Q57 -8 52 1 Q55 11 39 12 Q31 20 20 15 Q8 25 -5 16 Q-18 22 -28 15 Q-40 19 -44 8Z';
  fill(g,outline,p.leaf,p.line,1.5);fill(g,'M-44 -4 Q-42 -13 -29 -13 Q-27 -24 -15 -19 Q-5 -30 7 -22 Q20 -26 25 -17 Q38 -18 42 -8 Q35 -3 28 -5 Q18 4 9 -1 Q1 9 -11 4 Q-21 10 -28 4 Q-41 9 -44 -4Z',p.leaf2);
  fill(g,'M-29 -12 Q-24 -22 -15 -17 Q-6 -27 2 -21 Q5 -19 9 -20 Q5 -14 -3 -14 Q-13 -7 -19 -11Z',p.leaf3);
  line(g,'M-24 9 Q-17 7 -15 3 M11 10 Q19 7 20 4 M31 -8 Q36 -10 39 -8',p.leaf,1.3);g.restore();
 }
 function tree(g,p){
  ellipse(g,161,302,53,11,'#384e4329');
  fill(g,'M118 311 Q135 300 140 283 Q140 270 133 253 Q124 236 135 216 L144 197 Q135 190 119 189 Q100 184 88 174 L92 171 Q110 180 125 180 L139 182 Q122 166 118 148 L122 144 Q133 166 152 178 Q160 160 168 153 L181 144 L184 147 Q171 158 168 171 Q181 164 200 161 Q215 159 229 149 L233 151 Q224 165 207 170 Q182 178 164 196 L152 224 Q146 240 156 254 Q173 247 184 230 Q193 221 213 217 L221 207 L225 210 Q221 221 211 224 Q191 230 184 244 Q174 266 160 273 Q160 292 181 302 L203 309 Q179 312 159 302 Q153 314 139 316 L141 306Z','#826d56',p.line,2.4);
  fill(g,'M143 286 Q151 269 142 251 Q132 232 145 210 L155 194 Q154 208 149 225 Q145 241 155 254 Q160 265 154 282 L150 295Z','#a78a66');
  line(g,'M131 302 Q143 293 145 281 M150 270 Q149 255 143 248 M158 184 Q169 174 185 168 M164 265 Q174 254 180 245','#695b4a',2);
  [[89,166,.86,1],[119,145,.88,0],[154,135,.94,1],[197,144,.92,0],[227,146,.70,1],[214,209,.65,0],[174,165,.74,0],[119,172,.62,1],[82,181,.54,0]].forEach(v=>canopy(g,...v,p));
  [[86,182,.78],[119,187,.61],[146,155,.74],[185,170,.67],[211,161,.8],[232,214,.63],[101,159,.54],[164,145,.5]].forEach(v=>fruit(g,...v,p));
  [[103,185,.9,.6],[187,221,1,-.35],[228,213,.72,-.6],[76,183,.78,1.1],[229,152,.9,-.5]].forEach(v=>sprig(g,...v,p));
 }
 function slab(g,x,y,s,p,bed=false){
  g.save();g.translate(x,y);g.scale(s,s);ellipse(g,0,12,53,10,'#374e412f');
  fill(g,'M-38 0 L-24 1 L-23 13 L-32 16 L-42 11Z M20 1 L38 -2 L40 9 L32 14 L20 12Z',p.stoneDark,p.line);
  fill(g,'M-52 -6 Q-41 -14 -21 -14 L18 -15 Q40 -12 50 -6 L48 2 Q31 10 6 10 L-23 9 Q-42 7 -52 2Z',p.stone,p.line);
  fill(g,'M-52 -6 Q-44 -13 -19 -15 Q8 -18 32 -12 L50 -6 Q31 2 5 3 Q-24 4 -52 -6Z',p.stoneLight,p.line,1.2);
  if(bed){
   fill(g,'M-31 -9 Q-18 -14 8 -12 L35 -6 Q20 -1 -1 0 L-32 -5Z','#c7ae78','#897b5f',1);
   for(let i=0;i<6;i++)line(g,'M'+(-21+i*7)+' -9 l12 5','#e4cda0',1);
   fill(g,'M13 -13 L29 -15 Q39 -14 41 -8 L29 -5 L13 -8Z','#d2c7a6','#8c8c74',1.3);
  }else{fill(g,'M-50 -6 Q-41 -11 -29 -12 L-20 -11 Q-29 -6 -35 -6 Q-42 -1 -48 -3Z',p.moss);line(g,'M14 5 l7 1 5 -2 M-38 1 l7 2',p.stoneDark,1);}
  g.restore();
 }
 const ribbon='M511 126 Q527 128 553 124 C542 153 547 187 538 225 Q535 247 526 269 Q510 282 486 275 Q500 247 502 219 C509 184 501 151 511 126Z';
 function paint(g,r){
  const n=r.night,p=n?dark:day;g.save();g.lineJoin='round';g.lineCap='round';
  g.fillStyle=stopGradient(g,0,480,[[0,p.sky[0]],[.54,p.sky[1]],[1,p.sky[2]]]);g.fillRect(0,0,820,520);
  const halo=g.createRadialGradient(677,68,9,677,68,82);halo.addColorStop(0,n?'#ecdfb554':'#fff4bc9c');halo.addColorStop(1,'#fff0bd00');g.fillStyle=halo;g.fillRect(591,0,174,155);
  ellipse(g,677,68,24,24,n?'#f4e7c6':'#fbdca5');if(n){ellipse(g,684,60,20,21,'#40526a');for(let i=0;i<43;i++)ellipse(g,(i*131+53)%820,15+(i*37%147),i%4===0?1.35:.8,i%4===0?1.35:.8,'#f3e4bd');}
  fill(g,'M0 213 Q27 205 43 180 Q64 139 83 151 Q96 149 121 178 Q145 193 168 162 L190 129 Q206 94 229 105 Q239 89 249 71 Q259 55 271 65 Q280 67 294 109 Q310 139 325 130 Q348 119 361 90 Q370 68 388 75 Q405 75 426 118 Q452 160 477 140 Q495 126 514 149 Q548 189 584 153 Q610 119 637 138 Q655 155 679 150 Q709 145 730 124 Q752 98 768 108 Q787 122 820 116 L820 340 L0 340Z',p.far);
  fill(g,'M0 207 Q30 200 59 166 Q82 147 101 176 Q119 210 146 218 Q186 235 217 195 Q246 160 273 175 Q287 181 303 166 Q315 147 328 123 Q339 106 354 121 Q365 134 369 161 Q374 179 390 185 Q403 193 419 213 Q438 229 455 231 Q493 224 533 192 Q564 167 589 186 Q605 207 631 203 Q663 198 693 168 Q716 146 734 151 Q756 162 776 145 Q796 126 820 139 L820 339 L0 339Z',p.mid);
  fill(g,'M316 148 Q330 130 339 117 Q349 112 358 135 Q350 130 345 132 L337 148 Q329 154 327 167Z',p.far);
  fill(g,'M0 261 Q41 244 63 240 Q92 239 129 261 Q157 274 186 256 Q213 238 246 244 Q277 250 299 226 Q321 200 343 204 Q359 199 381 223 Q399 242 428 241 Q453 236 480 249 Q537 254 600 224 Q643 209 681 222 Q716 235 750 213 Q780 188 820 196 L820 388 L0 388Z',p.deep);
  [[64,104,.88,.74],[190,83,.60,.6],[414,112,.76,.64],[608,49,.44,.56],[759,121,.92,.59],[262,196,1.3,.38],[48,239,1.2,.48],[775,220,1.1,.54]].forEach(([x,y,s,a])=>cloud(g,x,y,s,p,a));
  fill(g,'M0 274 Q98 245 187 272 T373 266 Q452 241 532 266 T711 259 Q776 241 820 245 L820 520 L0 520Z',stopGradient(g,241,435,[[0,n?'#9aabb16b':'#f1edcc9e'],[1,n?'#9196a5':'#ebddc6']]));
  if(!n){for(let i=0;i<3;i++){g.save();g.translate(405+i*14,82-(i%2)*7);line(g,'M-4 0 Q-2 -1 0 2 Q2 -2 6 -2','#718b7a',1.2);g.restore();}}
  // A ledge with a visible rock underside gives the walkable ground a separate silhouette against the mist.
  fill(g,'M46 325 Q77 295 133 283 Q210 260 264 241 Q359 217 464 227 L641 216 Q726 232 765 280 L782 319 L758 349 L745 384 L713 400 L688 412 L664 437 L617 446 L584 462 L542 462 L506 475 L473 472 L428 485 L395 476 L352 479 L323 469 L283 468 L256 454 L225 449 L196 430 L153 426 L125 407 L110 382 L76 365Z',p.cliff,p.line,2.8);
  fill(g,'M55 329 L100 349 L126 371 L121 389 L143 406 L126 402 L108 380 L79 361Z M192 385 L246 400 L249 428 L271 454 L255 449 L232 432 L222 410Z M307 414 L349 418 L359 440 L347 468 L327 463 L341 449Z M448 422 L493 402 L499 422 L481 458 L456 467 L467 440Z M583 393 L624 377 L608 411 L582 445 L562 455 L574 427Z M680 363 L741 336 L726 363 L693 392 L673 402Z',p.deepWall);
  const top='M46 324 Q59 300 101 291 Q140 281 173 270 L245 245 Q283 237 325 230 Q392 212 449 219 Q528 209 596 223 Q671 220 710 240 Q747 254 761 278 Q782 297 773 313 Q753 338 716 349 Q683 364 652 369 Q622 387 586 391 Q548 415 496 419 Q452 435 410 438 Q356 441 318 431 Q272 435 239 420 Q184 410 153 390 Q121 383 94 360 Q59 352 46 324Z';
  fill(g,top,p.top,p.line,2.1);
  fill(g,'M51 327 Q91 347 111 348 Q144 368 161 369 Q186 390 220 391 Q261 414 291 411 Q323 426 354 421 Q377 434 409 425 Q443 429 464 415 Q493 417 513 408 Q545 399 563 398 L589 387 Q567 408 546 410 Q519 421 488 423 Q447 440 412 440 Q361 446 314 433 Q276 437 239 422 Q177 412 151 391 Q114 382 91 361 Q65 355 51 336Z',p.moss);
  fill(g,'M154 320 Q237 305 300 315 Q363 328 392 320 Q452 304 490 296 Q516 286 568 280 L650 264 L666 274 Q611 297 563 302 Q518 311 493 327 Q464 346 463 370 Q470 394 505 414 Q478 427 452 430 Q409 403 405 375 Q382 353 350 349 Q296 337 250 337 Q202 341 154 331Z',p.trail);
  for(const [x,y,k] of [[323,332,.8],[361,339,.85],[445,334,.75],[476,321,.72],[566,340,.8],[596,323,.68],[612,308,.63],[450,384,.65],[475,402,.72]]){g.save();g.translate(x,y);g.scale(k,k*.54);fill(g,'M-18 -2 Q-16 -7 -3 -8 L13 -6 L19 0 Q12 6 -1 7 L-14 6Z',p.stoneLight,p.stone,1.2);g.restore();}
  // The vault opens toward the player; the left veil leaves the straw mat inside the cave visible.
  fill(g,'M416 264 Q435 239 448 215 Q450 190 468 165 Q475 144 493 135 L505 107 Q524 98 536 86 Q558 70 580 87 Q596 70 618 76 Q644 74 660 99 Q679 100 697 117 L709 143 Q729 149 730 170 Q745 185 748 214 L763 240 L752 264 Q720 272 687 274 L651 290 L600 286 Q573 293 546 284 Q504 298 466 281Z',p.wall,p.line,2.6);
  fill(g,'M417 265 Q444 241 456 212 L463 192 L476 182 L487 155 L508 148 L522 126 L540 123 L540 105 L562 98 L578 86 L553 91 L532 105 L514 108 L500 134 L482 144 L470 165 L455 186 L447 211Z',p.stoneLight);
  fill(g,'M655 101 L676 117 L686 141 L704 149 L710 173 L726 181 L731 213 L744 236 L734 254 L704 269 L746 264 L759 242 L744 214 L743 196 L729 168 L724 154 L704 139 L695 118 L678 104Z',p.deepWall);
  fill(g,'M534 270 Q547 247 551 214 Q557 182 571 166 Q580 146 609 149 Q635 147 650 164 Q669 176 678 204 Q682 232 699 262 Q679 275 651 281 Q610 289 575 278Z',p.deepWall,p.line,2.6);
  fill(g,'M545 270 Q564 244 566 212 Q576 181 586 171 Q600 157 617 162 Q638 163 650 182 Q664 202 665 224 Q674 248 683 264 Q639 282 589 278Z',p.cave);
  fill(g,'M556 266 Q584 246 619 239 Q649 235 670 249 L685 264 Q631 286 579 276Z',p.inside);
  fill(g,'M567 205 Q580 177 590 171 L594 184 L600 173 L605 181 L612 164 Q632 164 642 181 Q634 174 626 174 L617 182 L613 177 L605 191 L596 182 L592 189 L588 179Z',p.deepWall);
  line(g,'M665 237 Q653 229 651 212 L646 203 M672 259 Q660 266 641 268 M580 217 L582 206 L586 201',p.inside,2);
  line(g,'M687 184 L697 195 L704 197 M685 145 L675 140 L670 130 M474 209 L488 192 L495 190 M542 101 L555 96',p.deepWall,2.2);
  fill(g,'M469 162 Q474 145 492 137 Q497 109 511 106 Q526 103 535 91 Q551 72 578 85 Q595 66 620 76 Q649 76 659 94 Q685 95 699 119 Q678 105 665 111 Q652 109 644 101 Q627 104 617 93 Q604 98 590 94 Q577 103 562 102 Q551 112 536 110 Q521 120 510 117 Q494 127 492 142 Q478 146 469 162Z',p.moss,p.line,1.6);
  fill(g,'M509 107 Q524 104 536 92 Q554 77 577 88 Q595 73 616 79 Q629 76 644 88 Q624 83 615 85 Q599 79 588 91 Q573 87 563 94 Q549 92 537 103Z',p.leaf3);
  // Carved lintel with cinnabar lettering, not a floating UI label.
  g.save();g.translate(604,127);g.rotate(-.055);fill(g,'M-39 -10 L-30 -16 L30 -15 L40 -7 L36 9 L-32 12 L-40 5Z',n?'#a89f8c':'#d9c69e',p.line,2);
  line(g,'M-31 -10 L23 -11',n?'#c3b79c':'#e9dbb8',1.5);g.font='bold 16px "KaiTi","STKaiti","Microsoft YaHei",serif';g.textAlign='center';g.fillStyle=n?'#583e44':'#8a4938';g.fillText('水 帘 洞',0,4);g.restore();
  fill(g,'M546 111 Q560 107 572 112 Q556 113 551 117 Q548 122 553 124 Q532 132 511 126 Q516 117 530 117 Q547 117 546 111Z',p.pool);
  line(g,'M519 124 Q526 122 535 122 Q547 120 545 117',p.fall,1.5);
  fill(g,ribbon,stopGradient(g,122,277,[[0,p.fall],[.6,n?'#83aab3':'#9dcec4'],[1,p.fall]]));
  fill(g,'M546 127 Q542 153 541 178 Q541 222 526 254 Q532 214 533 186 Q534 155 539 128Z',n?'#a6c7c59e':'#d9f0dca1');
  line(g,'M511 128 Q505 157 505 189 Q507 228 489 271 M549 131 Q542 150 541 183',p.spray,2.1);
  fill(g,'M474 273 Q495 262 518 267 Q541 267 555 277 Q571 288 566 298 Q564 304 581 310 Q600 319 577 328 Q556 339 528 334 Q502 336 493 327 Q481 318 499 310 Q518 300 504 291 Q484 286 470 283Z',p.pool,p.stone,2);
  line(g,'M481 278 Q497 283 515 277 M516 284 Q544 284 551 294 M507 323 Q517 329 534 328 M550 313 Q565 312 573 318',p.fall,2.4);
  fill(g,'M477 276 Q478 272 486 273 Q489 264 496 269 Q503 262 508 269 Q515 265 520 270 Q526 266 530 272 Q538 271 540 275 Q531 279 522 277 Q502 280 492 276Z',p.spray);
  line(g,'M671 111 Q680 120 672 132 Q662 139 669 148 M673 128 Q666 125 663 128 M691 125 Q700 136 694 149',p.leaf,2);sprig(g,672,134,.51,2,p);
  for(const [x,y,k] of [[480,285,.65],[563,304,.5],[577,327,.64],[501,325,.38]]){g.save();g.translate(x,y);g.scale(k,k);fill(g,'M-14 -1 L-9 -8 L2 -11 L12 -5 L14 1 L6 4 L-9 3Z',p.stone,p.line,1.1);fill(g,'M-12 -2 L-7 -8 L3 -10 L9 -5 L0 -2Z',p.stoneLight);g.restore();}
  slab(g,621,275,.89,p,true);
  banner(g,p,n);tree(g,p);slab(g,232,304,1,p);
  for(const [x,y,k] of [[111,318,.55],[290,292,.65],[194,366,.67],[337,409,.74],[644,356,.62],[732,279,.65],[460,262,.55],[528,112,.62]])sprig(g,x,y,k,0,p);
  for(const [x,y,s] of [[116,328,.56],[253,323,.42]])fruit(g,x,y,s,p);
  for(const [x,y,s] of [[135,310,.7],[179,298,.59],[215,375,.8],[536,367,.69],[700,275,.53],[326,415,.55]])flowers(g,x,y,s,p,n);
  line(g,'M156 385 Q165 388 174 385 M186 397 Q195 401 206 400 M317 433 Q333 437 344 434 M569 399 Q582 397 588 391',p.leaf,2);
  // A small stone lantern, readable as the light switch even in the daytime.
  g.save();g.translate(679,324);ellipse(g,0,24,22,7,'#3447372d');
  fill(g,'M-15 21 L-8 16 L-6 5 L-10 2 L-9 -12 L9 -12 L10 2 L6 5 L8 16 L15 21 L12 25 L-12 25Z',p.stone,p.line,1.6);
  fill(g,'M-6 -10 L6 -10 L6 0 L-6 0Z',n?'#ffd99a':'#e4c68d',p.line,1);
  fill(g,'M-17 -11 Q-8 -13 -3 -21 L3 -21 Q9 -13 17 -11 L13 -8 L-13 -8Z',p.stoneDark,p.line,1.6);ellipse(g,0,-22,3,3,p.stoneLight);g.restore();
  g.restore();
 }
 function breathe(g,r,time){
  const p=r.night?dark:day;g.save();g.lineCap='round';g.save();g.clip(new Path2D(ribbon));
  for(let i=0;i<10;i++){let y=124+(time*(25+i%3*8)+i*29)%151;let x=513+(i*13%33)-Math.max(0,y-172)*.14;
   g.strokeStyle=i%3?p.spray:p.fall;g.globalAlpha=i%3?.55:.8;g.lineWidth=i%3?1.4:2.7;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-.3,y+6,x-2.3,y+13+i%4);g.stroke();}
  g.restore();for(let i=0;i<3;i++){let f=(time*.46+i/3)%1;g.globalAlpha=(1-f)*.70;g.strokeStyle=p.spray;g.lineWidth=1.25;g.beginPath();g.ellipse(i===2?544:509,i===2?321:277,4+f*22,1+f*4.5,-.03,0,Math.PI*2);g.stroke();}
  g.globalAlpha=1;
  if(r.night){const glow=g.createRadialGradient(679,319,1,679,319,46);glow.addColorStop(0,'#ffd18b7a');glow.addColorStop(1,'#ffc76b00');g.fillStyle=glow;g.fillRect(633,273,92,92);
   for(let i=0;i<6;i++){g.globalAlpha=.3+.6*(.5+.5*Math.sin(time*1.4+i));ellipse(g,180+(i*87%448)+4*Math.sin(time+i),255+(i*29%69)+3*Math.cos(time+i),1.7,1.7,'#f9e8a5');}
  }else{for(let i=0;i<4;i++){const f=(time*.082+i*.268)%1;g.save();g.translate(99+i*32+f*36+5*Math.sin(f*10+i),165+i%2*17+f*115);g.rotate(f*5+i);g.globalAlpha=.6*Math.sin(Math.PI*f);ellipse(g,0,0,3.5,1.6,'#df9582');g.restore();}}
  g.restore();
 }
 function route(from,key){
  // 来往洞口从泉的右侧走，不穿过水面。
  if((key==='bed' && from.x-from.y<.59)||(key!=='bed'&&from.x-from.y>.59&&from.x+from.y<.76))return [[.79,.18,0],sites[key].spot];
  return [sites[key].spot];
 }
 return {sites,paint,breathe,route};
})();
