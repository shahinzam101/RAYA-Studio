// The AudioContext resamples the selected mono input to 16 kHz.
class CaptionInput extends AudioWorkletProcessor {
  constructor(){
    super();
    this.chunk=new Float32Array(512);
    this.offset=0;
  }
  process(inputs){
    const channel=inputs[0][0];
    if(!channel)return true;
    this.chunk.set(channel,this.offset);
    this.offset+=channel.length;
    if(this.offset===this.chunk.length){
      this.port.postMessage(this.chunk,[this.chunk.buffer]);
      this.chunk=new Float32Array(512);
      this.offset=0;
    }
    return true;
  }
}
registerProcessor("caption-input",CaptionInput);
