class FadingBrush {
   constructor(x,y,brushSize, fadeTime,Bcolor=[255,255,255]){
      this.x = x;
      this.y = y;
      this.brushSize = brushSize;
      this.fadeTime = fadeTime;
      // 复制一份颜色，并保证有第 4 个值（透明度），默认不透明 255
      this.Bcolor = [Bcolor[0], Bcolor[1], Bcolor[2], Bcolor[3] ?? 255];
   }
   show(){
    noStroke();
    fill(...this.Bcolor);          // 用自己当前的透明度画，才会渐隐
    circle(this.x, this.y, this.brushSize);
   }
   fade(){
    this.Bcolor[3]-= 255/this.fadeTime;
   }
}

function fadingBrush(x, y, brushSize, fadeTime, fadingArr=[], Bcolor=[255,255,255]) {
    fadingArr.push(new FadingBrush(x, y, brushSize, fadeTime, Bcolor));
   
    for(let i=fadingArr.length-1; i>=0; i--){   // 倒着遍历，才能边走边删
      let p = fadingArr[i];
      p.show();
      p.fade();
      if (p.Bcolor[3] <= 0) fadingArr.splice(i, 1);   // 完全透明了就删掉，不然数组会越来越长
    }
}